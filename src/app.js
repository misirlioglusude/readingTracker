// Ekranlar arası ortak bağlam. main.js doldurur; ekran modülleri buradan çağırır (döngüsel import olmasın diye).
export const app = {
  tab: 'today',
  render: () => {},
  go: (_tab) => {},
  openBook: (_id) => {},
  openAdd: () => {},
  openPaywall: (_source) => {},
  offer: (_id, _vars) => {},
  openCard: (_kind, _data) => {}
};

/** data-act="..." tıklamaları için kayıt defteri: ad → (el, ev) => void */
export const actions = {};
export const register = (map) => Object.assign(actions, map);
