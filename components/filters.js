import { E } from '../utils/format.js';
import { I } from '../utils/icons.js';
export function catalogFilters({query,kind,statusFilter,category,categories}){return `<div class="search">${I('search',18)}<input id="q" value="${E(query)}" placeholder="Cari ${kind.toLowerCase()}..." aria-label="Pencarian"></div><div class="statusfilter"><select id="statusFilter" aria-label="Status">${[['active','Aktif'],['inactive','Nonaktif'],['all','Semua status']].map(([k,l])=>`<option value="${k}" ${statusFilter===k?'selected':''}>${l}</option>`).join('')}</select></div><div class="filter"><select id="cat" aria-label="Kategori"><option value="all">Semua kategori</option>${categories.map(c=>`<option value="${E(c)}" ${category===c?'selected':''}>${E(c)}</option>`).join('')}</select></div>`;}

