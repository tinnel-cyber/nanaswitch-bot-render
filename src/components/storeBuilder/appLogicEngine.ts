// Moteur Web App No-Code : AppState Réactif, Data Binding ({{...}}), Conditions (visibleIf), Boucles (repeatOn) & Workflows (runWorkflow)

export function getByPath(obj: any, path?: string): any {
  if (!obj || !path) return undefined;
  return String(path)
    .split('.')
    .reduce((acc, key) => (acc != null ? acc[key] : undefined), obj);
}

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function setByPath(obj: Record<string, any>, path: string, value: any): void {
  const keys = String(path).split('.');
  let curr: Record<string, any> = obj;
  for (let i = 0; i < keys.length - 1; i++) {
    const k = keys[i];
    if (FORBIDDEN_KEYS.has(k)) return;
    if (curr[k] == null || typeof curr[k] !== 'object') {
      curr[k] = {};
    }
    curr = curr[k];
  }
  const last = keys[keys.length - 1];
  if (!FORBIDDEN_KEYS.has(last)) {
    curr[last] = value;
  }
}

export interface AppStore {
  getAll: () => Record<string, any>;
  get: (path: string) => any;
  set: (path: string, value: any) => void;
  toggle: (path: string) => void;
  push: (path: string, item: any) => void;
}

export function createAppStore(
  initialData: Record<string, any> = {},
  onChange: (data: Record<string, any>) => void = () => {}
): AppStore {
  const data: Record<string, any> = JSON.parse(JSON.stringify(initialData));

  return {
    getAll: () => data,
    get: (path: string) => getByPath(data, path),
    set: (path: string, value: any) => {
      setByPath(data, path, value);
      onChange(data);
    },
    toggle: (path: string) => {
      const next = !Boolean(getByPath(data, path));
      setByPath(data, path, next);
      onChange(data);
    },
    push: (path: string, item: any) => {
      const arr = getByPath(data, path);
      if (Array.isArray(arr)) {
        arr.push(item);
        onChange(data);
      }
    },
  };
}

export function interpolateText(
  template: any,
  storeData: Record<string, any>,
  localScope: Record<string, any> = {}
): any {
  if (typeof template !== 'string') return template;
  if (!template.includes('{{')) return template;
  const mergedScope = { ...storeData, ...localScope };
  return template.replace(/\{\{\s*([^}]+)\s*\}\}/g, (_, path) => {
    const val = getByPath(mergedScope, path.trim());
    return val !== undefined && val !== null ? String(val) : '';
  });
}

export interface VisibleIfRule {
  path?: string;
  equals?: any;
  notEquals?: any;
  gt?: number;
  lt?: number;
}

export function isNodeVisible(
  visibleIf: VisibleIfRule | undefined | null,
  storeData: Record<string, any>,
  localScope: Record<string, any> = {}
): boolean {
  if (!visibleIf || !visibleIf.path) return true;
  const mergedScope = { ...storeData, ...localScope };
  const val = getByPath(mergedScope, visibleIf.path);

  if ('equals' in visibleIf && visibleIf.equals !== undefined) return val === visibleIf.equals;
  if ('notEquals' in visibleIf && visibleIf.notEquals !== undefined) return val !== visibleIf.notEquals;
  if ('gt' in visibleIf && visibleIf.gt !== undefined) return Number(val) > Number(visibleIf.gt);
  if ('lt' in visibleIf && visibleIf.lt !== undefined) return Number(val) < Number(visibleIf.lt);
  return Boolean(val);
}

export function resolveRepeatScopes(
  node: { repeatOn?: string } | null | undefined,
  storeData: Record<string, any>,
  parentScope: Record<string, any> = {}
): Array<Record<string, any>> {
  if (!node?.repeatOn) return [parentScope];
  const merged = { ...storeData, ...parentScope };
  const list = getByPath(merged, node.repeatOn);
  if (!Array.isArray(list)) return [];
  return list.map((item, index) => ({
    ...parentScope,
    $item: item,
    $index: index,
  }));
}

export interface WorkflowAction {
  type: 'setState' | 'toggleState' | 'navigate' | 'fetchApi';
  path?: string;
  value?: any;
  to?: string;
  url?: string;
  method?: string;
  headers?: Record<string, string>;
  body?: any;
  saveTo?: string;
  loadingPath?: string;
  errorPath?: string;
}

export async function runWorkflow(
  actions: WorkflowAction[] = [],
  store: AppStore,
  localScope: Record<string, any> = {}
): Promise<void> {
  if (!Array.isArray(actions) || !store) return;

  for (const act of actions) {
    switch (act.type) {
      case 'setState': {
        if (!act.path) break;
        const val =
          typeof act.value === 'string'
            ? interpolateText(act.value, store.getAll(), localScope)
            : act.value;
        store.set(act.path, val);
        break;
      }

      case 'toggleState': {
        if (act.path) store.toggle(act.path);
        break;
      }

      case 'navigate': {
        if (act.to) store.set('route', act.to);
        break;
      }

      case 'fetchApi': {
        const loadingPath = act.loadingPath || 'isLoading';
        try {
          store.set(loadingPath, true);
          const url = interpolateText(act.url || '', store.getAll(), localScope);
          const res = await fetch(url, {
            method: act.method || 'GET',
            headers: act.headers || { 'Content-Type': 'application/json' },
            body: act.body ? JSON.stringify(act.body) : undefined,
          });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const json = await res.json();
          if (act.saveTo) store.set(act.saveTo, json);
        } catch (err: any) {
          store.set(act.errorPath || 'apiError', err?.message || 'Erreur API');
        } finally {
          store.set(loadingPath, false);
        }
        break;
      }
    }
  }
}

export const DEFAULT_APP_STATE: Record<string, any> = {
  route: '/dashboard',
  isModalOpen: false,
  isLoading: false,
  apiError: '',
  products: [
    { title: 'Offre Starter', price: '19€' },
    { title: 'Offre Pro', price: '49€' },
  ],
};

export const APP_LOGIC_RUNTIME_JS = `
(function() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  function getByPath(obj, path) {
    if (!obj || !path) return undefined;
    return String(path).split('.').reduce(function(acc, key) {
      return acc != null ? acc[key] : undefined;
    }, obj);
  }
  function setByPath(obj, path, value) {
    var keys = String(path).split('.');
    var curr = obj;
    for (var i = 0; i < keys.length - 1; i++) {
      var k = keys[i];
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') return;
      if (curr[k] == null || typeof curr[k] !== 'object') curr[k] = {};
      curr = curr[k];
    }
    var last = keys[keys.length - 1];
    if (last !== '__proto__' && last !== 'constructor' && last !== 'prototype') {
      curr[last] = value;
    }
  }
  function interpolateText(tpl, storeData, localScope) {
    if (typeof tpl !== 'string' || tpl.indexOf('{{') === -1) return tpl;
    var merged = Object.assign({}, storeData, localScope || {});
    return tpl.replace(/\\{\\{\\s*([^}]+)\\s*\\}\\}/g, function(_, path) {
      var v = getByPath(merged, path.trim());
      return v !== undefined && v !== null ? String(v) : '';
    });
  }
  function isNodeVisible(rule, storeData, localScope) {
    if (!rule || !rule.path) return true;
    var merged = Object.assign({}, storeData, localScope || {});
    var val = getByPath(merged, rule.path);
    if ('equals' in rule && rule.equals !== undefined) return val === rule.equals;
    if ('notEquals' in rule && rule.notEquals !== undefined) return val !== rule.notEquals;
    if ('gt' in rule && rule.gt !== undefined) return Number(val) > Number(rule.gt);
    if ('lt' in rule && rule.lt !== undefined) return Number(val) < Number(rule.lt);
    return Boolean(val);
  }
  function createAppStore(initialData, onChange) {
    var data = JSON.parse(JSON.stringify(initialData || {}));
    return {
      getAll: function() { return data; },
      get: function(p) { return getByPath(data, p); },
      set: function(p, v) { setByPath(data, p, v); onChange(data); },
      toggle: function(p) { setByPath(data, p, !Boolean(getByPath(data, p))); onChange(data); },
      push: function(p, item) {
        var arr = getByPath(data, p);
        if (Array.isArray(arr)) { arr.push(item); onChange(data); }
      }
    };
  }
  async function runWorkflow(actions, store, localScope) {
    if (!Array.isArray(actions)) return;
    for (var i = 0; i < actions.length; i++) {
      var act = actions[i];
      if (act.type === 'setState' && act.path) {
        var val = typeof act.value === 'string' ? interpolateText(act.value, store.getAll(), localScope) : act.value;
        store.set(act.path, val);
      } else if (act.type === 'toggleState' && act.path) {
        store.toggle(act.path);
      } else if (act.type === 'navigate' && act.to) {
        store.set('route', act.to);
      } else if (act.type === 'fetchApi') {
        var lp = act.loadingPath || 'isLoading';
        try {
          store.set(lp, true);
          var url = interpolateText(act.url || '', store.getAll(), localScope);
          var res = await fetch(url, {
            method: act.method || 'GET',
            headers: act.headers || { 'Content-Type': 'application/json' },
            body: act.body ? JSON.stringify(act.body) : undefined
          });
          if (!res.ok) throw new Error('HTTP ' + res.status);
          var json = await res.json();
          if (act.saveTo) store.set(act.saveTo, json);
        } catch (err) {
          store.set(act.errorPath || 'apiError', err.message || 'Erreur API');
        } finally {
          store.set(lp, false);
        }
      }
    }
  }
  function renderAppBindings() {
    var data = window.nfAppStore.getAll();
    document.querySelectorAll('[data-visible-if]').forEach(function(el) {
      try {
        var rule = JSON.parse(el.getAttribute('data-visible-if') || 'null');
        el.hidden = !isNodeVisible(rule, data, {});
      } catch (e) {}
    });
    document.querySelectorAll('[data-bind-template]').forEach(function(el) {
      var tpl = el.getAttribute('data-bind-template');
      if (tpl !== null) el.textContent = interpolateText(tpl, data, {});
    });
  }
  window.nfAppStore = createAppStore(window.__NF_INITIAL_APP_STATE__ || ${JSON.stringify(DEFAULT_APP_STATE)}, renderAppBindings);
  window.nfRunWorkflow = function(actions, scope) { return runWorkflow(actions, window.nfAppStore, scope || {}); };
  document.addEventListener('click', function(e) {
    var target = e.target instanceof Element ? e.target.closest('[data-on-click]') : null;
    if (!target) return;
    try {
      var actions = JSON.parse(target.getAttribute('data-on-click') || '[]');
      runWorkflow(actions, window.nfAppStore, {});
    } catch (err) {}
  });
  renderAppBindings();
})();
`;
