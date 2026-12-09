document.addEventListener('DOMContentLoaded', () => {
    const data = window.RADAR || window.RADAR_DATA;
    if (!data) {
        document.body.textContent = 'Error: window.RADAR payload not found. Ensure ../data.js is loaded properly.';
        return;
    }
    const els = {
        search: document.getElementById('search'),
        category: document.getElementById('category-filter'),
        chain: document.getElementById('chain-filter'),
        watchlist: document.getElementById('watchlist-filter'),
        clear: document.getElementById('clear-filters'),
        count: document.getElementById('result-count'),
        list: document.getElementById('token-list'),
        details: document.getElementById('detail-content'),
        emptyState: document.getElementById('empty-state'),
        meta: document.getElementById('meta-info')
    };
    let selectedSlug = null;
    // Defensively handle sets for filters
    const categories = new Set();
    const chains = new Set();
    (data.rows || []).forEach(r => {
        if (r.category) categories.add(r.category);
        if (r.chains) {
            const arr = Array.isArray(r.chains) ? r.chains : r.chains.split(',').map(s => s.trim());
            arr.forEach(c => chains.add(c));
        }
    });
    
    const appendOptions = (set, selectEl) => {
        Array.from(set).sort().forEach(item => {
            const opt = document.createElement('option');
            opt.value = item;
            opt.textContent = item;
            selectEl.appendChild(opt);
        });
    };
    appendOptions(categories, els.category);
    appendOptions(chains, els.chain);
    const fmtUsd = (val) => val != null ? `$${new Intl.NumberFormat('en-US').format(Math.round(val))}` : 'N/A';
    
    // Safe DOM creator
    const el = (tag, text, className) => {
        const e = document.createElement(tag);
        if (text) e.textContent = text;
        if (className) e.className = className;
        return e;
    };
    const renderList = () => {
        els.list.textContent = '';
        const query = els.search.value.toLowerCase().trim();
        const cat = els.category.value;
        const chain = els.chain.value;
        const watch = els.watchlist.checked;
        const filtered = (data.rows || []).filter(r => {
            const matchName = !query || (r.name || '').toLowerCase().includes(query) || (r.slug || '').toLowerCase().includes(query);
            const matchCat = !cat || r.category === cat;
            
            let matchChain = !chain;
            if (chain && r.chains) {
                const arr = Array.isArray(r.chains) ? r.chains : r.chains.split(',').map(s => s.trim());
                matchChain = arr.includes(chain);
            }
            
            const matchWatch = !watch || r.watchlist;
            return matchName && matchCat && matchChain && matchWatch;
        });
        els.count.textContent = `${filtered.length} Protocol${filtered.length !== 1 ? 's' : ''}`;
        const filters = [query && `Search: ${query}`, cat, chain, watch && 'Watchlist'].filter(Boolean);
        if (filters.length) els.count.textContent += ` | Filters: ${filters.join(' · ')}`;
        if (selectedSlug && !filtered.some(r => r.slug === selectedSlug)) {
            selectedSlug = null;
            els.details.classList.add('hidden');
            els.emptyState.classList.remove('hidden');
        }
        if (!filtered.length) els.list.appendChild(el('li', 'No matching protocols. Clear filters to show all results.', 'list-item'));
        filtered.forEach(r => {
            const li = el('li', '', 'list-item');
            li.setAttribute('tabindex', '0');
            if (r.slug === selectedSlug) li.classList.add('selected');
            
            const rankCol = el('div', '', 'col-rank');
            rankCol.appendChild(el('span', `#${r.rank || '-'}`, 'rank'));
            rankCol.appendChild(el('span', r.name || 'Unknown', 'name'));
            
            const tvlCol = el('div', fmtUsd(r.implied_value_usd), 'col-tvl');
            
            li.appendChild(rankCol);
            li.appendChild(tvlCol);
            
            const triggerSelect = () => {
                selectedSlug = r.slug;
                const prev = els.list.querySelector('.selected');
                if (prev) prev.classList.remove('selected');
                li.classList.add('selected');
                renderDetails(r);
            };
            li.addEventListener('click', triggerSelect);
            li.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    triggerSelect();
                }
            });
            els.list.appendChild(li);
        });
    };
    const renderDetails = (r) => {
        els.emptyState.classList.add('hidden');
        els.details.classList.remove('hidden');
        els.details.textContent = '';
        // Header
        const header = el('div', '', 'detail-header');
        header.appendChild(el('h2', r.name));
        const tags = el('div', '', 'tags');
        if (r.category) tags.appendChild(el('span', r.category, 'tag'));
        if (r.chains) {
            const chainStr = Array.isArray(r.chains) ? r.chains.join(', ') : r.chains;
            tags.appendChild(el('span', `Chains: ${chainStr}`, 'tag'));
        }
        if (r.scope) tags.appendChild(el('span', r.scope.toUpperCase(), 'tag scope'));
        if (r.watchlist) tags.appendChild(el('span', '★ Watchlist', 'tag watch'));
        header.appendChild(tags);
        els.details.appendChild(header);
        // Metrics Grid
        const grid = el('div', '', 'metrics-grid');
        const addMetric = (label, val) => {
            const card = el('div', '', 'metric-card');
            card.appendChild(el('div', label, 'metric-label'));
            card.appendChild(el('div', val, 'metric-val'));
            grid.appendChild(card);
        };
        addMetric('TVL (USD)', fmtUsd(r.tvl_usd));
        addMetric('Base market-cap scenario', fmtUsd(r.implied_value_usd));
        const low = fmtUsd(r.low_usd);
        const high = fmtUsd(r.high_usd);
        addMetric('Implied Value Range', `${low} - ${high}`);
        addMetric('7D Change', r.change_7d != null ? `${r.change_7d}%` : 'N/A');
        addMetric('Age (Days)', r.age_days != null ? r.age_days : 'N/A');
        els.details.appendChild(grid);
        // Status & Evidence
        const infoSec = el('div', '', 'info-section');
        infoSec.appendChild(el('h3', 'Research & Evidence'));
        
        const addRow = (label, val) => {
            const row = el('div', '', 'info-row');
            row.appendChild(el('div', label, 'info-label'));
            row.appendChild(el('div', val, 'info-val'));
            infoSec.appendChild(row);
        };
        // Explicit "No token recorded" per instruction for unrecorded rank table
        addRow('Token Status', r.token_status || 'No token recorded'); 
        if (r.listed_at) addRow('Listed Date', r.listed_at);
        addRow('Model Basis', r.model_basis || 'N/A');
        addRow('Peer Count', r.peer_count != null ? r.peer_count : 'N/A');
        if (r.peer_multiple != null) addRow('Peer Multiple', r.peer_multiple);
        if (r.growth_factor != null) addRow('Growth Factor', r.growth_factor);
        if (r.age_factor != null) addRow('Age Factor', r.age_factor);
        
        els.details.appendChild(infoSec);
        // Steps
        if (r.farm_steps) {
            const farmSec = el('div', '', 'info-section');
            farmSec.appendChild(el('h3', 'Research Steps'));
            const steps = el('ol');
            for (const step of [].concat(r.farm_steps)) steps.appendChild(el('li', step));
            farmSec.appendChild(steps);
            els.details.appendChild(farmSec);
        }
    };
    const setup = () => {
        els.meta.textContent = `Snapshot As of: ${data.as_of || 'Unknown'} | Source: ${data.source || 'Offline Data'}`;
        
        els.emptyState.textContent = '';
        els.emptyState.appendChild(el('h2', 'Snapshot overview'));
        els.emptyState.appendChild(el('p', `${data.counts?.ranked} ranked · ${data.counts?.watchlist} watchlist · ${data.counts?.token_recorded} already-token-recorded references`));
        if (data.method?.formula) els.emptyState.appendChild(el('p', data.method.formula));
        if (data.method?.limitations) els.emptyState.appendChild(el('p', data.method.limitations));
        els.emptyState.appendChild(el('p', 'Select a protocol to see the peer factors, valuation range and research steps.'));
        const apply = () => renderList();
        els.search.addEventListener('input', apply);
        els.category.addEventListener('change', apply);
        els.chain.addEventListener('change', apply);
        els.watchlist.addEventListener('change', apply);
        
        els.clear.addEventListener('click', () => {
            els.search.value = '';
            els.category.value = '';
            els.chain.value = '';
            els.watchlist.checked = false;
            renderList();
        });
        renderList();
    };
    setup();
});
