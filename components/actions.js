import { I } from '../utils/icons.js';
export const B=(a,label,cls='',extra='')=>`<button type="button" class="btn ${cls}" data-a="${a}" ${extra}>${label}</button>`;
export const iconButton=(action,icon,label,extra='')=>B(action,I(icon),'icon-action ghost',`aria-label="${label}" title="${label}" ${extra}`);
export const quantityStepper=(value,min=1)=>`<div class="stepper">${B('quantity-minus',I('minus'),'icon-action',value<=min?'disabled aria-label="Kurangi"':'aria-label="Kurangi"')}<b>${value}</b>${B('quantity-plus',I('plus'),'icon-action','aria-label="Tambah jumlah"')}</div>`;
