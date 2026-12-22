import {playerDirectoryProfileURL} from './player-url.js';

export function extrasSelection(org, storage = () => window.localStorage) {
  const key = 'hms:extras:player:' + org.toLowerCase();
  const valid = id => /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id);
  function read() {
    try {
      const id = storage().getItem(key);
      return valid(id) ? id : null;
    } catch { return null; }
  }
  function save(id) {
    try {
      if (valid(id)) storage().setItem(key, id);
      else storage().removeItem(key);
    } catch { /* Storage is optional. Profile links still work. */ }
  }
  return {read, save};
}

export function openExtras(root, {org, lang}, query, modules, mount, instance) {
  const selection = extrasSelection(org);
  if (query.get('reset') === '1') {
    selection.save(null);
    query.delete('reset');
    history.replaceState(null, '', location.pathname + '?' + query);
  } else {
    const id = selection.read();
    if (id) {
      location.replace(playerDirectoryProfileURL(org, id, {lang, modules, extras:true}));
      return;
    }
  }
  mount(root, {org, lang, modules, instance, directoryNavigation:true, extras:true,
    onPick:selection.save});
}

export function extrasName(value) {
  const parts = value.trim().split(/\s+/);
  return parts.length >= 2 && parts.every(part => /\p{L}/u.test(part)) ? parts.join(' ') : '';
}
