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
  if (typeof NativeFiles.readSharedChunk === 'function' && typeof NativeFiles.releaseSharedFile === 'function') {
    // Native only exposes opaque IDs for the content URIs the user explicitly shared.
    // Reading starts from the Preview button, not when the share Intent arrives.
    window.aghsanReadSharedFile = async function(metadata) {
      if (!metadata || !/^[a-f0-9-]{36}$/.test(metadata.id) ||
          typeof metadata.name !== 'string' || typeof metadata.mime !== 'string' ||
          !Number.isSafeInteger(metadata.size) || metadata.size < 1 || metadata.size > 32*1024*1024) throw Error('shared file');
      const parts = [];
      for (let offset=0; offset<metadata.size; offset+=32768) {
        const encoded=NativeFiles.readSharedChunk(token,metadata.id,offset);
        if(typeof encoded!=='string'||encoded.length>44000)throw Error('shared file');
        const binary=atob(encoded), size=Math.min(32768,metadata.size-offset);
        if(binary.length!==size)throw Error('shared file');
        const bytes=new Uint8Array(size);
        for(let i=0;i<size;i++)bytes[i]=binary.charCodeAt(i);
        parts.push(bytes);
        if((offset/32768)%8===7)await new Promise(resolve=>setTimeout(resolve,0));
      }
      return new File(parts,metadata.name,{type:metadata.mime});
    };
    window.aghsanReleaseSharedFile = function(id) {
      if(typeof id==='string'&&/^[a-f0-9-]{36}$/.test(id))NativeFiles.releaseSharedFile(token,id);
    };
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
      if (blob.size > 32*1024*1024) throw Error('export');
      const bytes = new Uint8Array(await blob.arrayBuffer());
      // No await after begin: overlapping clicks cannot interleave chunks.
      if (!NativeFiles.begin(token, link.download || 'aghsan-export', blob.type, blob.size)) return;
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
