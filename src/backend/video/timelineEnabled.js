// Shared with the studio so it can yield the codecs without loading the editor.
export function timelineEnabled() {
  try {
    return (
      !!navigator.gpu && localStorage.getItem('fil.webgpuTimeline') === '1'
    );
  } catch {
    return false;
  }
}
