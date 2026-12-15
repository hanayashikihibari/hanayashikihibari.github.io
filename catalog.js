// The only integration point. A JSON endpoint can replace this file.
export const catalogURL = './data/projects.json';

const isText = value => typeof value === 'string' && value.trim() !== '';
function expect(ok) {
  if (!ok) throw new Error('Invalid project catalog');
}
export function downloadURL(raw, base) {
  if (!isText(raw) || /[\\\x00-\x1f\x7f]/.test(raw)) return null;
  const path = raw.trim();
  if (/^(?:\/\/|[?#])/.test(path)) return null;
  try {
    const target = new URL(path, base);
    if (target.username || target.password) return null;
    if (/^https:\/\//i.test(path) && target.protocol === 'https:') return target.href;
    if (/^[a-z][a-z0-9+.\-]*:/i.test(path) || target.origin !== new URL(base).origin) return null;
    return ['http:', 'https:'].includes(target.protocol) ? target.href : null;
  } catch { return null }
}
export function readCatalog(data, base) {
  expect(data?.schemaVersion === 1 && Array.isArray(data.projects));
  const ids = new Set();
  const projects = data.projects.map(project => {
    expect(isText(project?.id) && !ids.has(project.id) && isText(project.name) && Array.isArray(project.releases));
    ids.add(project.id);
    const versions = new Set();
    const releases = project.releases.map(release => {
      expect(isText(release?.version) && !versions.has(release.version));
      versions.add(release.version);
      expect(/^\d{4}-\d{2}-\d{2}$/.test(release.date) && new Date(release.date).toISOString().slice(0,10) === release.date);
      expect(Array.isArray(release.changes) && release.changes.every(isText) && Array.isArray(release.downloads));
      const downloads = release.downloads.map(item => {
        const url = downloadURL(item?.url, base);
        expect(url && isText(item.label));
        return {label:item.label, url};
      });
      return {version:release.version, date:release.date, changes:release.changes, downloads};
    }).sort((a,b) => b.date.localeCompare(a.date));
    return {name:project.name, summary:isText(project.summary) ? project.summary : '', releases};
  });
  const timeline = projects.flatMap(project => project.releases.map(release => ({...release, name:project.name})))
    .sort((a,b) => b.date.localeCompare(a.date));
  return {projects,timeline};
}
