// Moteur Web App No-Code : AppState Persistant (localStorage), Data Binding ({{...}}),
// Conditions (visibleIf), Boucles (repeatOn), Routeur URL (/produit/:id) & Workflows (runWorkflow)
import { useEffect, useRef } from 'react';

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
  deleteKey: (key: string) => void;
  toggle: (path: string) => void;
  push: (path: string, item: any) => void;
  reset: () => void;
}

export function createPersistentAppStore(
  storageKey = 'flexstudio_app_state',
  defaultState: Record<string, any> = {},
  onChange: (data: Record<string, any>) => void = () => {}
): AppStore {
  let data: Record<string, any> = JSON.parse(JSON.stringify(defaultState));

  try {
    if (typeof localStorage !== 'undefined') {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          data = { ...data, ...parsed };
        }
      }
    }
  } catch (_) {
    // Fallback silencieux si localStorage est bloqué
  }

  const persistAndNotify = () => {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(storageKey, JSON.stringify(data));
      }
    } catch (_) {}
    onChange(data);
  };

  return {
    getAll: () => data,
    get: (path: string) => getByPath(data, path),
    set: (path: string, value: any) => {
      setByPath(data, path, value);
      persistAndNotify();
    },
    deleteKey: (key: string) => {
      if (FORBIDDEN_KEYS.has(key)) return;
      delete data[key];
      persistAndNotify();
    },
    toggle: (path: string) => {
      const next = !Boolean(getByPath(data, path));
      setByPath(data, path, next);
      persistAndNotify();
    },
    push: (path: string, item: any) => {
      const arr = getByPath(data, path);
      if (Array.isArray(arr)) {
        arr.push(item);
        persistAndNotify();
      }
    },
    reset: () => {
      data = JSON.parse(JSON.stringify(defaultState));
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.removeItem(storageKey);
        }
      } catch (_) {}
      onChange(data);
    },
  };
}

export function createAppStore(
  initialData: Record<string, any> = {},
  onChange: (data: Record<string, any>) => void = () => {}
): AppStore {
  return createPersistentAppStore('flexstudio_app_state', initialData, onChange);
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

export function interpolateDeep(
  value: any,
  storeData: Record<string, any>,
  localScope: Record<string, any> = {}
): any {
  if (typeof value === 'string') return interpolateText(value, storeData, localScope);
  if (Array.isArray(value)) return value.map((item) => interpolateDeep(item, storeData, localScope));
  if (value && typeof value === 'object') {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(value)) {
      if (!FORBIDDEN_KEYS.has(k)) {
        out[k] = interpolateDeep(v, storeData, localScope);
      }
    }
    return out;
  }
  return value;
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

  if ((visibleIf as any).not) return !Boolean(val);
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

export interface AppRouter {
  navigate: (path: string) => void;
  matchRoute: (pattern: string, currentPath: string) => { matched: boolean; params: Record<string, string> };
  destroy: () => void;
}

export function matchRoute(
  pattern: string,
  currentPath: string
): { matched: boolean; params: Record<string, string> } {
  const pParts = pattern.split('/').filter(Boolean);
  const cParts = currentPath.split('/').filter(Boolean);
  if (pParts.length !== cParts.length) return { matched: false, params: {} };

  const params: Record<string, string> = {};
  for (let i = 0; i < pParts.length; i++) {
    if (pParts[i].startsWith(':')) {
      params[pParts[i].slice(1)] = decodeURIComponent(cParts[i]);
    } else if (pParts[i] !== cParts[i]) {
      return { matched: false, params: {} };
    }
  }
  return { matched: true, params };
}

export function createRouter(
  store: AppStore,
  routePatterns: string[] = ['/'],
  useHistoryPushState = false
): AppRouter {
  const syncRouteToStore = (path: string) => {
    let matchedParams: Record<string, string> = {};
    for (const pattern of routePatterns) {
      const res = matchRoute(pattern, path);
      if (res.matched) {
        matchedParams = res.params;
        break;
      }
    }
    store.set('route', path);
    store.set('routeParams', matchedParams);
  };

  const navigate = (path: string) => {
    if (useHistoryPushState && typeof window !== 'undefined') {
      try {
        window.history.pushState({ path }, '', path);
      } catch (_) {}
    }
    syncRouteToStore(path);
  };

  const onPopState = () => {
    if (typeof window !== 'undefined') {
      syncRouteToStore(window.location.pathname || '/');
    }
  };

  if (useHistoryPushState && typeof window !== 'undefined') {
    window.addEventListener('popstate', onPopState);
  }

  return {
    navigate,
    matchRoute,
    destroy: () => {
      if (useHistoryPushState && typeof window !== 'undefined') {
        window.removeEventListener('popstate', onPopState);
      }
    },
  };
}

export interface RouteConfig {
  path: string;
  onMountWorkflow?: any[];
}

export function usePageMountWorkflow({
  currentRoute,
  routeParams,
  routes,
  runWorkflow: execWorkflow,
}: {
  currentRoute: string;
  routeParams: Record<string, string>;
  routes: RouteConfig[];
  runWorkflow: (actions: any[], scope?: Record<string, any>) => Promise<void> | void;
}): void {
  const lastExecutedKeyRef = useRef<string>('');
  const paramsKey = JSON.stringify(routeParams || {});

  useEffect(() => {
    const executionKey = `${currentRoute}::${paramsKey}`;
    if (lastExecutedKeyRef.current === executionKey) return;

    const matchedRoute = routes.find((r) => matchRoute(r.path, currentRoute || '/').matched);
    lastExecutedKeyRef.current = executionKey;

    if (matchedRoute?.onMountWorkflow?.length) {
      execWorkflow(matchedRoute.onMountWorkflow, { routeParams });
    }
  }, [currentRoute, paramsKey]);
}

export function triggerRouteMountWorkflow(
  currentRoute: string,
  routes: RouteConfig[],
  runWorkflowFn: (actions: any[], scope?: Record<string, any>) => void,
  routeParams: Record<string, string> = {}
): void {
  const matched = routes.find((r) => matchRoute(r.path, currentRoute || '/').matched);
  if (matched?.onMountWorkflow?.length) {
    runWorkflowFn(matched.onMountWorkflow, { routeParams });
  }
}

export interface WorkflowAction {
  type: 'setState' | 'toggleState' | 'navigate' | 'fetchApi' | 'baas';
  /** Action 'baas' : opération sur le backend intégré (collections + comptes) */
  op?: 'list' | 'get' | 'insert' | 'update' | 'delete' | 'login' | 'register' | 'logout' | 'me';
  collection?: string;
  id?: string;
  /** Données (interpolées avec {{...}}) ou chemin AppState contenant l'objet */
  data?: any;
  dataFromPath?: string;
  /** Filtres de liste : { champ: valeur, _q, _sort, _order, _limit, _offset } */
  query?: Record<string, string | number>;
  projectId?: string;
  /** Workflow à exécuter après succès */
  onSuccess?: WorkflowAction[];
  path?: string;
  value?: any;
  to?: string;
  url?: string;
  method?: string;
  headers?: Record<string, string>;
  body?: any;
  bodyFromPath?: string;
  saveTo?: string;
  loadingPath?: string;
  errorPath?: string;
}

export async function runWorkflow(
  actions: WorkflowAction[] = [],
  store: AppStore,
  localScope: Record<string, any> = {},
  router: AppRouter | null = null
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
        const target = interpolateText(act.to || '', store.getAll(), localScope);
        if (!target) break;
        if (router) router.navigate(target);
        else store.set('route', target);
        break;
      }

      case 'baas': {
        const snap = store.getAll();
        const pid = String(act.projectId || store.get('baas.projectId') || 'default');
        const client = createBaaSClient('/api/baas', pid, store);
        const collection = interpolateText(act.collection || '', snap, localScope);
        const id = interpolateText(act.id || '', snap, localScope);
        const target = act.saveTo || collection;
        const rawData = act.dataFromPath ? store.get(act.dataFromPath) : act.data;
        const data = rawData !== undefined ? interpolateDeep(rawData, snap, localScope) : {};
        const query = act.query ? interpolateDeep(act.query, snap, localScope) : undefined;
        try {
          switch (act.op) {
            case 'list': await client.listCollection(collection, target, query); break;
            case 'get': store.set(target, await client.getItem(collection, id)); break;
            case 'insert': await client.insertItem(collection, data, target); break;
            case 'update': await client.updateItem(collection, id, data, target); break;
            case 'delete': await client.deleteItem(collection, id, target); break;
            case 'login': await client.login(data.email, data.password); break;
            case 'register': await client.register(data.email, data.password, data.name); break;
            case 'logout': client.logout(); break;
            case 'me': await client.me(); break;
          }
          if (act.onSuccess?.length) await runWorkflow(act.onSuccess, store, localScope, router);
        } catch {
          // l'erreur est déjà exposée dans apiError ; on interrompt la suite du workflow
          return;
        }
        break;
      }

      case 'fetchApi': {
        const loadingPath = act.loadingPath || 'isLoading';
        const errorPath = act.errorPath || 'apiError';
        try {
          store.set(loadingPath, true);
          const stateSnapshot = store.getAll();
          const url = interpolateText(act.url || '', stateSnapshot, localScope);

          const headers: Record<string, string> = { 'Content-Type': 'application/json' };
          if (act.headers) {
            for (const [k, v] of Object.entries(act.headers)) {
              headers[k] = String(interpolateText(String(v), stateSnapshot, localScope));
            }
          }

          let payload = act.bodyFromPath ? store.get(act.bodyFromPath) : act.body;
          if (payload !== undefined) {
            payload = interpolateDeep(payload, stateSnapshot, localScope);
          }

          const method = (act.method || 'GET').toUpperCase();
          const res = await fetch(url, {
            method,
            headers,
            body: payload !== undefined && method !== 'GET' ? JSON.stringify(payload) : undefined,
          });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const json = await res.json();
          if (act.saveTo) store.set(act.saveTo, json);
          store.set(errorPath, null);
        } catch (err: any) {
          store.set(errorPath, err?.message || 'Erreur API');
        } finally {
          store.set(loadingPath, false);
        }
        break;
      }
    }
  }
}

export function createBaaSClient(
  baseApiUrl = '/api/baas',
  projectId = 'default',
  store: AppStore
) {
  const call = async (path: string, method = 'GET', body?: any) => {
    store.set('isLoading', true);
    store.set('apiError', null);
    try {
      const token = store.get('auth.token');
      const res = await fetch(`${baseApiUrl}${path}`, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'X-Project-Id': projectId,
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
      const json = await res.json().catch(() => ({}));
      if (res.status === 401 && token) {
        // Session expirée / invalide : on déconnecte proprement
        store.set('auth', { token: null, user: null });
      }
      if (!res.ok) throw new Error(json?.message || `HTTP ${res.status}`);
      return json;
    } catch (err: any) {
      store.set('apiError', err?.message || 'Erreur BaaS');
      throw err;
    } finally {
      store.set('isLoading', false);
    }
  };

  const col = (c: string) => encodeURIComponent(c);
  const qs = (query?: Record<string, string | number>) => {
    if (!query) return '';
    const p = new URLSearchParams();
    Object.entries(query).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') p.set(k, String(v));
    });
    const str = p.toString();
    return str ? `?${str}` : '';
  };

  return {
    login: async (email: string, password: string) => {
      const data = await call('/auth/login', 'POST', { email, password });
      store.set('auth', { token: data.token, user: data.user });
      return data;
    },
    register: async (email: string, password: string, name?: string) => {
      const data = await call('/auth/register', 'POST', { email, password, name });
      store.set('auth', { token: data.token, user: data.user });
      return data;
    },
    me: async () => {
      const data = await call('/auth/me', 'GET');
      store.set('auth.user', data.user);
      return data.user;
    },
    changePassword: (currentPassword: string, newPassword: string) =>
      call('/auth/change-password', 'POST', { currentPassword, newPassword }),
    logout: () => {
      store.set('auth', { token: null, user: null });
    },
    listCollection: async (
      collection: string,
      saveToPath = collection,
      query?: Record<string, string | number>
    ) => {
      const rows = await call(`/collections/${col(collection)}${qs(query)}`, 'GET');
      store.set(saveToPath, rows);
      return rows;
    },
    getItem: (collection: string, id: string) =>
      call(`/collections/${col(collection)}/${encodeURIComponent(id)}`, 'GET'),
    insertItem: async (
      collection: string,
      item: Record<string, any>,
      saveToPath = collection
    ) => {
      const created = await call(`/collections/${col(collection)}`, 'POST', item);
      const current = store.get(saveToPath);
      store.set(saveToPath, Array.isArray(current) ? [...current, created] : [created]);
      return created;
    },
    /** merge=true : PATCH (fusion) ; merge=false : PUT (remplacement) */
    updateItem: async (
      collection: string,
      id: string,
      patch: Record<string, any>,
      saveToPath = collection,
      merge = true
    ) => {
      const updated = await call(
        `/collections/${col(collection)}/${encodeURIComponent(id)}`,
        merge ? 'PATCH' : 'PUT',
        patch
      );
      const current = store.get(saveToPath);
      if (Array.isArray(current)) {
        store.set(saveToPath, current.map((r: any) => (r && r.id === id ? updated : r)));
      }
      return updated;
    },
    deleteItem: async (collection: string, id: string, saveToPath = collection) => {
      await call(`/collections/${col(collection)}/${encodeURIComponent(id)}`, 'DELETE');
      const current = store.get(saveToPath);
      if (Array.isArray(current)) {
        store.set(saveToPath, current.filter((r: any) => !(r && r.id === id)));
      }
      return true;
    },
  };
}

export const DEFAULT_APP_STATE: Record<string, any> = {
  route: '/dashboard',
  routeParams: {},
  isModalOpen: false,
  isLoading: false,
  apiError: null,
  searchQuery: '',
  auth: { token: '' },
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
  function interpolateDeep(val, storeData, localScope) {
    if (typeof val === 'string') return interpolateText(val, storeData, localScope);
    if (Array.isArray(val)) return val.map(function(x) { return interpolateDeep(x, storeData, localScope); });
    if (val && typeof val === 'object') {
      var out = {};
      Object.keys(val).forEach(function(k) {
        if (k !== '__proto__' && k !== 'constructor' && k !== 'prototype') {
          out[k] = interpolateDeep(val[k], storeData, localScope);
        }
      });
      return out;
    }
    return val;
  }
  function isNodeVisible(rule, storeData, localScope) {
    if (!rule || !rule.path) return true;
    var merged = Object.assign({}, storeData, localScope || {});
    var val = getByPath(merged, rule.path);
    if (rule.not) return !Boolean(val);
    if ('equals' in rule && rule.equals !== undefined) return val === rule.equals;
    if ('notEquals' in rule && rule.notEquals !== undefined) return val !== rule.notEquals;
    if ('gt' in rule && rule.gt !== undefined) return Number(val) > Number(rule.gt);
    if ('lt' in rule && rule.lt !== undefined) return Number(val) < Number(rule.lt);
    return Boolean(val);
  }
  function createPersistentAppStore(storageKey, defaultState, onChange) {
    var data = JSON.parse(JSON.stringify(defaultState || {}));
    try {
      var saved = localStorage.getItem(storageKey);
      if (saved) data = Object.assign({}, data, JSON.parse(saved));
    } catch (_) {}
    function persist() {
      try { localStorage.setItem(storageKey, JSON.stringify(data)); } catch (_) {}
      onChange(data);
    }
    return {
      getAll: function() { return data; },
      get: function(p) { return getByPath(data, p); },
      set: function(p, v) { setByPath(data, p, v); persist(); },
      deleteKey: function(k) {
        if (k === '__proto__' || k === 'constructor' || k === 'prototype') return;
        delete data[k];
        persist();
      },
      toggle: function(p) { setByPath(data, p, !Boolean(getByPath(data, p))); persist(); },
      push: function(p, item) {
        var arr = getByPath(data, p);
        if (Array.isArray(arr)) { arr.push(item); persist(); }
      },
      reset: function() {
        data = JSON.parse(JSON.stringify(defaultState || {}));
        try { localStorage.removeItem(storageKey); } catch (_) {}
        onChange(data);
      }
    };
  }
  function matchRoute(pattern, currentPath) {
    var pParts = pattern.split('/').filter(Boolean);
    var cParts = currentPath.split('/').filter(Boolean);
    if (pParts.length !== cParts.length) return { matched: false, params: {} };
    var params = {};
    for (var i = 0; i < pParts.length; i++) {
      if (pParts[i].charAt(0) === ':') params[pParts[i].slice(1)] = decodeURIComponent(cParts[i]);
      else if (pParts[i] !== cParts[i]) return { matched: false, params: {} };
    }
    return { matched: true, params: params };
  }
  function getAppBasePrefix() {
    var m = (window.location.pathname || '').match(new RegExp('^(/app/[^/]+)(?:/|$)'));
    return m ? m[1] : '';
  }
  function stripAppPrefix(path) {
    var p = path || '/';
    var prefix = getAppBasePrefix();
    if (prefix && p.indexOf(prefix) === 0) {
      p = p.slice(prefix.length) || '/';
    }
    return p;
  }
  function createRouter(store, routePatterns) {
    function sync(rawPath) {
      var path = stripAppPrefix(rawPath);
      var matchedParams = {};
      (routePatterns || ['/']).forEach(function(pt) {
        var r = matchRoute(pt, path);
        if (r.matched) matchedParams = r.params;
      });
      store.set('route', path);
      store.set('routeParams', matchedParams);
    }
    window.addEventListener('popstate', function() { sync(window.location.pathname || '/'); });
    return {
      sync: sync,
      navigate: function(path) {
        var clean = stripAppPrefix(path);
        var prefix = getAppBasePrefix();
        var full = prefix ? (prefix + (clean === '/' ? '' : clean)) : clean;
        try { window.history.pushState({ path: clean }, '', full || '/'); } catch (_) {}
        sync(clean);
      },
      matchRoute: matchRoute
    };
  }
  async function runWorkflow(actions, store, localScope, router) {
    if (!Array.isArray(actions)) return;
    for (var i = 0; i < actions.length; i++) {
      var act = actions[i];
      if (act.type === 'setState' && act.path) {
        var val = typeof act.value === 'string' ? interpolateText(act.value, store.getAll(), localScope) : act.value;
        store.set(act.path, val);
      } else if (act.type === 'toggleState' && act.path) {
        store.toggle(act.path);
      } else if (act.type === 'navigate' && act.to) {
        var target = interpolateText(act.to, store.getAll(), localScope);
        if (router) router.navigate(target);
        else store.set('route', target);
      } else if (act.type === 'baas') {
        try {
          var bs = store.getAll();
          var pid = String(act.projectId || store.get('baas.projectId') || 'default');
          var colName = interpolateText(act.collection || '', bs, localScope);
          var itemId = interpolateText(act.id || '', bs, localScope);
          var tgt = act.saveTo || colName;
          var rawData = act.dataFromPath ? store.get(act.dataFromPath) : act.data;
          var bdata = rawData !== undefined ? interpolateDeep(rawData, bs, localScope) : {};
          var bq = act.query ? interpolateDeep(act.query, bs, localScope) : null;
          var qstr = '';
          if (bq) {
            var up = new URLSearchParams();
            Object.keys(bq).forEach(function(k) { if (bq[k] !== '' && bq[k] != null) up.set(k, String(bq[k])); });
            qstr = up.toString() ? '?' + up.toString() : '';
          }
          var base = '/api/baas';
          var tok = store.get('auth.token');
          var bcall = async function(path, method, body) {
            store.set('isLoading', true);
            store.set('apiError', null);
            try {
              var r = await fetch(base + path, {
                method: method,
                headers: Object.assign({ 'Content-Type': 'application/json', 'X-Project-Id': pid }, tok ? { Authorization: 'Bearer ' + tok } : {}),
                body: body !== undefined ? JSON.stringify(body) : undefined
              });
              var j = await r.json().catch(function() { return {}; });
              if (r.status === 401 && tok) store.set('auth', { token: null, user: null });
              if (!r.ok) throw new Error(j.message || ('HTTP ' + r.status));
              return j;
            } catch (e) { store.set('apiError', e.message || 'Erreur BaaS'); throw e; }
            finally { store.set('isLoading', false); }
          };
          var cp = '/collections/' + encodeURIComponent(colName);
          var ip = cp + '/' + encodeURIComponent(itemId);
          var cur;
          if (act.op === 'list') store.set(tgt, await bcall(cp + qstr, 'GET'));
          else if (act.op === 'get') store.set(tgt, await bcall(ip, 'GET'));
          else if (act.op === 'insert') {
            var created = await bcall(cp, 'POST', bdata);
            cur = store.get(tgt); store.set(tgt, Array.isArray(cur) ? cur.concat([created]) : [created]);
          } else if (act.op === 'update') {
            var upd = await bcall(ip, 'PATCH', bdata);
            cur = store.get(tgt);
            if (Array.isArray(cur)) store.set(tgt, cur.map(function(r) { return r && r.id === itemId ? upd : r; }));
          } else if (act.op === 'delete') {
            await bcall(ip, 'DELETE');
            cur = store.get(tgt);
            if (Array.isArray(cur)) store.set(tgt, cur.filter(function(r) { return !(r && r.id === itemId); }));
          } else if (act.op === 'login' || act.op === 'register') {
            var ad = await bcall('/auth/' + act.op, 'POST', bdata);
            store.set('auth', { token: ad.token, user: ad.user });
          } else if (act.op === 'logout') store.set('auth', { token: null, user: null });
          else if (act.op === 'me') store.set('auth.user', (await bcall('/auth/me', 'GET')).user);
          if (act.onSuccess && act.onSuccess.length) await runWorkflow(act.onSuccess, store, localScope, router);
        } catch (e) { return; }
      } else if (act.type === 'fetchApi') {
        var lp = act.loadingPath || 'isLoading';
        var ep = act.errorPath || 'apiError';
        try {
          store.set(lp, true);
          var snap = store.getAll();
          var url = interpolateText(act.url || '', snap, localScope);
          var headers = { 'Content-Type': 'application/json' };
          if (act.headers) {
            Object.keys(act.headers).forEach(function(k) {
              headers[k] = interpolateText(String(act.headers[k]), snap, localScope);
            });
          }
          var payload = act.bodyFromPath ? store.get(act.bodyFromPath) : act.body;
          if (payload !== undefined) payload = interpolateDeep(payload, snap, localScope);
          var method = (act.method || 'GET').toUpperCase();
          var res = await fetch(url, {
            method: method,
            headers: headers,
            body: payload !== undefined && method !== 'GET' ? JSON.stringify(payload) : undefined
          });
          if (!res.ok) throw new Error('HTTP ' + res.status);
          var json = await res.json();
          if (act.saveTo) store.set(act.saveTo, json);
          store.set(ep, null);
        } catch (err) {
          store.set(ep, err.message || 'Erreur API');
        } finally {
          store.set(lp, false);
        }
      }
    }
  }
  function nfEsc(v) {
    return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function renderRepeats(data) {
    document.querySelectorAll('[data-fs-repeat]').forEach(function(el) {
      if (el.__nfTpl === undefined) el.__nfTpl = el.innerHTML;
      var rows = getByPath(data, el.getAttribute('data-fs-repeat'));
      if (!Array.isArray(rows)) rows = [];
      var sig = JSON.stringify(rows);
      if (el.__nfSig === sig) return;
      el.__nfSig = sig;
      var tpl = el.__nfTpl;
      var emptyHtml = el.getAttribute('data-fs-empty') || '';
      el.innerHTML = rows.length ? rows.map(function(row) {
        return tpl.replace(/\\{\\{\\s*item\\.([A-Za-z0-9_.-]+)\\s*\\}\\}/g, function(_, f) { return nfEsc(getByPath(row, f)); });
      }).join('') : emptyHtml;
    });
  }
  function renderRouteViews(data) {
    var views = document.querySelectorAll('[data-fs-route]');
    if (!views.length) return;
    var cur = data.route || '/';
    var matchedView = null;
    views.forEach(function(v) {
      var pat = v.getAttribute('data-fs-route') || '/';
      if (pat !== '/' && matchRoute(pat, cur).matched) matchedView = v;
    });
    if (!matchedView) {
      views.forEach(function(v) {
        if ((v.getAttribute('data-fs-route') || '/') === '/') matchedView = v;
      });
    }
    views.forEach(function(v) {
      var active = v === matchedView;
      v.hidden = !active;
      if (active) {
        var col = v.getAttribute('data-fs-detail-col');
        var pName = v.getAttribute('data-fs-detail-param') || 'id';
        var pVal = data.routeParams ? data.routeParams[pName] : '';
        if (col && pVal && v.__nfLoadedId !== pVal) {
          v.__nfLoadedId = pVal;
          runWorkflow([{ type: 'baas', op: 'get', collection: col, id: String(pVal), saveTo: 'item' }], window.nfAppStore, {}, window.nfRouter);
        }
      }
    });
  }
  function renderAppBindings() {
    var data = window.nfAppStore.getAll();
    renderRouteViews(data);
    renderRepeats(data);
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
    document.querySelectorAll('[data-bind-path]').forEach(function(el) {
      var v = getByPath(data, el.getAttribute('data-bind-path'));
      if (v !== undefined && document.activeElement !== el) {
        if (el.type === 'checkbox') el.checked = Boolean(v);
        else el.value = String(v);
      }
    });
  }
  window.nfAppStore = createPersistentAppStore('flexstudio_app_state', window.__NF_INITIAL_APP_STATE__ || ${JSON.stringify(DEFAULT_APP_STATE)}, renderAppBindings);
  window.nfRouter = createRouter(window.nfAppStore, window.__NF_ROUTE_PATTERNS__ || ['/']);
  window.nfRouter.sync(window.location.pathname || '/');
  window.nfRunWorkflow = function(actions, scope) { return runWorkflow(actions, window.nfAppStore, scope || {}, window.nfRouter); };
  function setFieldError(el, msg) {
    var wrap = el.closest('[data-fs-field]') || el.parentElement;
    var errEl = wrap ? wrap.querySelector('.fs-field-error') : null;
    if (errEl) {
      errEl.textContent = msg || '';
      errEl.style.display = msg ? 'block' : 'none';
    }
    el.style.borderColor = msg ? '#f43f5e' : '';
  }
  function validateFormFields() {
    var ok = true;
    document.querySelectorAll('[data-bind-path]').forEach(function(el) {
      if (el.closest('[hidden]')) return;
      var msg = '';
      var custom = el.getAttribute('data-error-msg') || '';
      if (el.hasAttribute('required')) {
        if (el.type === 'checkbox' && !el.checked) msg = custom || 'Ce champ est requis.';
        else if (el.type !== 'checkbox' && !String(el.value || '').trim()) msg = custom || 'Ce champ est requis.';
      }
      if (!msg && el.type === 'email' && el.value && !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(el.value)) {
        msg = custom || 'Adresse e-mail invalide.';
      }
      var minL = parseInt(el.getAttribute('minlength') || '0', 10);
      if (!msg && minL > 0 && String(el.value || '').length < minL) {
        msg = custom || ('Minimum ' + minL + ' caractères requis.');
      }
      setFieldError(el, msg);
      if (msg) ok = false;
    });
    return ok;
  }
  document.addEventListener('input', function(e) {
    var el = e.target instanceof Element ? e.target.closest('[data-bind-path]') : null;
    if (!el || el.tagName === 'SELECT' || el.type === 'checkbox') return;
    setFieldError(el, '');
    window.nfAppStore.set(el.getAttribute('data-bind-path'), el.value);
  });
  document.addEventListener('change', function(e) {
    var el = e.target instanceof Element ? e.target.closest('[data-bind-path]') : null;
    if (!el) return;
    setFieldError(el, '');
    window.nfAppStore.set(el.getAttribute('data-bind-path'), el.type === 'checkbox' ? el.checked : el.value);
  });
  document.addEventListener('click', function(e) {
    var link = e.target instanceof Element ? e.target.closest('a[href]') : null;
    if (link && !link.hasAttribute('data-on-click')) {
      var href = link.getAttribute('href') || '';
      if (href.charAt(0) === '/' && document.querySelector('[data-fs-route]')) {
        var pats = window.__NF_ROUTE_PATTERNS__ || [];
        var matchesSpa = pats.some(function(pt) { return pt !== '/' && matchRoute(pt, href).matched; }) || href === '/';
        if (matchesSpa) {
          e.preventDefault();
          window.nfRouter.navigate(href);
          return;
        }
      }
    }
    var target = e.target instanceof Element ? e.target.closest('[data-on-click]') : null;
    if (!target) return;
    try {
      var actions = JSON.parse(target.getAttribute('data-on-click') || '[]');
      var needsValidation = Array.isArray(actions) && actions.some(function(a) {
        return a && a.type === 'baas' && (a.op === 'insert' || a.op === 'update' || a.op === 'login' || a.op === 'register');
      });
      if (needsValidation && !validateFormFields()) return;
      runWorkflow(actions, window.nfAppStore, {}, window.nfRouter);
    } catch (err) {}
  });
  document.addEventListener('submit', function(e) {
    var form = e.target instanceof Element ? e.target.closest('form[data-on-submit]') : null;
    if (!form) return;
    e.preventDefault();
    try {
      var actions = JSON.parse(form.getAttribute('data-on-submit') || '[]');
      runWorkflow(actions, window.nfAppStore, {}, window.nfRouter);
    } catch (err) {}
  });
  renderAppBindings();
  document.querySelectorAll('[data-on-mount]').forEach(function(el) {
    try {
      var actions = JSON.parse(el.getAttribute('data-on-mount') || '[]');
      if (Array.isArray(actions) && actions.length) {
        runWorkflow(actions, window.nfAppStore, {}, window.nfRouter);
      }
    } catch (err) {}
  });
})();
`;
