// Service de synchronisation Dossier Local (File System Access API) & Push GitHub multi-fichiers en 1 commit

export type ProjectFilesMap = Record<string, string>;

export function isLocalFileSystemSupported(): boolean {
  return typeof window !== 'undefined' && 'showDirectoryPicker' in window;
}

export async function connectLocalDirectory(): Promise<FileSystemDirectoryHandle> {
  if (!isLocalFileSystemSupported()) {
    throw new Error(
      'API dossier local non supportée sur ce navigateur (utilisez Chrome/Edge ou exportez en ZIP).'
    );
  }
  const dirHandle = await (window as any).showDirectoryPicker({ mode: 'readwrite' });
  return dirHandle;
}

export async function syncFilesToLocalDirectory(
  rootDirHandle: FileSystemDirectoryHandle,
  files: ProjectFilesMap
): Promise<{ writtenCount: number }> {
  const perm = await (rootDirHandle as any).requestPermission({ mode: 'readwrite' });
  if (perm !== 'granted') throw new Error('Permission d’écriture refusée sur le dossier.');

  let writtenCount = 0;

  for (const [relativePath, content] of Object.entries(files)) {
    const parts = relativePath
      .split('/')
      .filter((seg) => Boolean(seg) && seg !== '.' && seg !== '..');
    const fileName = parts.pop();
    if (!fileName) continue;

    let currentDir = rootDirHandle;
    for (const folder of parts) {
      currentDir = await currentDir.getDirectoryHandle(folder, { create: true });
    }

    const fileHandle = await currentDir.getFileHandle(fileName, { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(content);
    await writable.close();
    writtenCount++;
  }

  return { writtenCount };
}

export async function readLocalFile(
  rootDirHandle: FileSystemDirectoryHandle,
  relativePath: string
): Promise<string> {
  const parts = relativePath
    .split('/')
    .filter((seg) => Boolean(seg) && seg !== '.' && seg !== '..');
  const fileName = parts.pop();
  if (!fileName) throw new Error('Chemin de fichier invalide.');
  let currentDir = rootDirHandle;
  for (const folder of parts) {
    currentDir = await currentDir.getDirectoryHandle(folder);
  }
  const fileHandle = await currentDir.getFileHandle(fileName);
  const file = await fileHandle.getFile();
  return file.text();
}

async function ghFetch(url: string, token: string, init: RequestInit = {}) {
  const res = await fetch(`https://api.github.com${url}`, {
    ...init,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || `Erreur GitHub (${res.status})`);
  return data;
}

export async function listUserGithubRepos(token: string) {
  return ghFetch('/user/repos?sort=updated&per_page=30', token);
}

export async function createGithubRepo(token: string, name: string, isPrivate = true) {
  return ghFetch('/user/repos', token, {
    method: 'POST',
    body: JSON.stringify({ name, private: isPrivate, auto_init: true }),
  });
}

export async function pushFilesToGithubRepo({
  token,
  owner,
  repo,
  branch = 'main',
  commitMessage = 'Mise à jour depuis FlexStudio Pro',
  files,
}: {
  token: string;
  owner: string;
  repo: string;
  branch?: string;
  commitMessage?: string;
  files: ProjectFilesMap;
}): Promise<{ commitSha: string; commitUrl: string }> {
  const refData = await ghFetch(`/repos/${owner}/${repo}/git/ref/heads/${branch}`, token);
  const latestCommitSha = refData.object.sha;

  const commitData = await ghFetch(`/repos/${owner}/${repo}/git/commits/${latestCommitSha}`, token);
  const baseTreeSha = commitData.tree.sha;

  const treeEntries = await Promise.all(
    Object.entries(files).map(async ([path, content]) => {
      const blob = await ghFetch(`/repos/${owner}/${repo}/git/blobs`, token, {
        method: 'POST',
        body: JSON.stringify({ content, encoding: 'utf-8' }),
      });
      return {
        path: path.replace(/^\/+/, ''),
        mode: '100644',
        type: 'blob',
        sha: blob.sha,
      };
    })
  );

  const newTree = await ghFetch(`/repos/${owner}/${repo}/git/trees`, token, {
    method: 'POST',
    body: JSON.stringify({ base_tree: baseTreeSha, tree: treeEntries }),
  });

  const newCommit = await ghFetch(`/repos/${owner}/${repo}/git/commits`, token, {
    method: 'POST',
    body: JSON.stringify({
      message: commitMessage,
      tree: newTree.sha,
      parents: [latestCommitSha],
    }),
  });

  await ghFetch(`/repos/${owner}/${repo}/git/refs/heads/${branch}`, token, {
    method: 'PATCH',
    body: JSON.stringify({ sha: newCommit.sha }),
  });

  return {
    commitSha: newCommit.sha,
    commitUrl: `https://github.com/${owner}/${repo}/commit/${newCommit.sha}`,
  };
}

export function buildProjectFilesMap({
  html,
  spaConfigs,
  blocksByPage,
}: {
  html: string;
  spaConfigs: { _redirects: string; _headers?: string; 'vercel.json': string };
  blocksByPage: Record<string, any[]>;
}): ProjectFilesMap {
  const files: ProjectFilesMap = {
    'index.html': html,
    _redirects: spaConfigs._redirects,
    ...(spaConfigs._headers ? { _headers: spaConfigs._headers } : {}),
    'vercel.json': spaConfigs['vercel.json'],
  };
  let appIdx = 0;
  Object.values(blocksByPage || {}).forEach((blocks) => {
    if (!Array.isArray(blocks)) return;
    blocks.forEach((b) => {
      const code = b?.data?.code || b?.code;
      if (b?.type === 'custom_tsx_app' && typeof code === 'string' && code.trim()) {
        const name = appIdx === 0 ? 'src/App.tsx' : `src/components/${b.id || `Block${appIdx}`}.tsx`;
        files[name] = code;
        appIdx++;
      }
    });
  });
  return files;
}
