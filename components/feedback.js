import { E } from '../utils/format.js';
import { I } from '../utils/icons.js';
const semantic={success:['Berhasil','check'],warning:['Peringatan','warn'],error:['Gagal','error'],info:['Informasi','info']};
export function notification(type,description,title=semantic[type][0]){return `<div class="notice ${type}" role="${type==='error'?'alert':'status'}">${I(semantic[type][1])}<div><strong class="notice-title">${E(title)}</strong><div class="notice-description">${E(description)}</div></div></div>`;}
export function toast(description){return `<div class="toast" role="status">${I('check',18)}<span class="grow">${E(description)}</span><button type="button" class="toast-close" data-a="dismiss-toast" aria-label="Tutup notifikasi">${I('close',18)}</button></div>`;}

