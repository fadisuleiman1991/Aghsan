(function(token) {
  if (window.__aghsanAndroidHooks) return;
  window.__aghsanAndroidHooks = true;
  // The token is scoped to this closure, never a DOM attribute or iframe message.
  if (typeof NativeFiles.supportsDirectGuideDownload === 'function' &&
      typeof NativeFiles.downloadGuide === 'function' && NativeFiles.supportsDirectGuideDownload(token)) {
    window.aghsanDownloadGuide = function(language) { return NativeFiles.downloadGuide(token, language); };
  }
  if (typeof NativeFiles.shareTree === 'function') {
    window.aghsanShareTree = function(url) { return NativeFiles.shareTree(token, url); };
  }
  if (typeof NativeFiles.closeApp === 'function') {
    window.aghsanRequestClose = function() {
      const request = new Event('aghsan:native-close', {cancelable: true});
      Object.defineProperty(request, 'finish', {value: function(){ NativeFiles.closeApp(token); }});
      return !window.dispatchEvent(request);
    };
  }
  document.addEventListener('click', async function(event) {
    const link = event.target.closest && event.target.closest('a[download]');
    if (!link || !link.href.startsWith('blob:' + location.origin + '/')) return;
    event.preventDefault();
    try {
      const blob = await (await fetch(link.href)).blob();
      if (!NativeFiles.begin(token, link.download || 'aghsan-export', blob.type, blob.size)) throw Error('export');
      const bytes = new Uint8Array(await blob.arrayBuffer());
      for (let offset = 0; offset < bytes.length; offset += 32768) {
        let binary = '';
        for (const byte of bytes.subarray(offset, offset + 32768)) binary += String.fromCharCode(byte);
        if (!NativeFiles.chunk(token, btoa(binary))) throw Error('chunk');
      }
      NativeFiles.finish(token);
    } catch (error) { NativeFiles.failed(token); }
  }, true);
  const open = window.open;
  window.open = function(url, target) {
    if ((!url || url === 'about:blank') && target === '_blank') {
      let html = '';
      return {document: {write: function(value) {html += String(value);}, close: function(){}, images: []},
        focus: function(){}, print: function(){NativeFiles.printHtml(token, html);}};
    }
    return open.apply(window, arguments);
  };
  window.print = function() { NativeFiles.print(token); };
})(TOKEN_PLACEHOLDER);
