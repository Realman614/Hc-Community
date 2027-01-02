    (() => {
      const status = document.getElementById('startup');
      const retry = document.getElementById('retry');
      if (window.top !== window.self) {
        const direct = document.createElement('a');
        direct.href = location.href;
        direct.target = '_blank';
        direct.rel = 'noopener noreferrer';
        direct.textContent = 'Open HC Club in a new tab';
        status.replaceChildren(direct);
        return;
      }
      try {
        const pref = JSON.parse(localStorage.getItem('hcSky.interface') || '{}');
        const day = pref?.theme === 'day' || (pref?.theme === 'auto' && matchMedia('(prefers-color-scheme: light)').matches);
        document.body.dataset.theme = day ? 'day' : 'night';
        document.documentElement.dataset.theme = document.body.dataset.theme;
        document.documentElement.style.colorScheme = day ? 'light' : 'dark';
      } catch {}
      if (location.protocol === 'file:') {
        status.textContent = 'Open HC Club through a local web server or visit the published website.';
        return;
      }
      retry.onclick = () => location.reload();
      function offerRetry(message) {
        if (!status.isConnected) return;
        status.textContent = message;
        retry.hidden = false;
      }
      let loaded = false;
      const timer = setTimeout(() => offerRetry(loaded
        ? 'Connecting to your account is taking longer than usual. You can wait or try again.'
        : 'HC Club is still downloading. You can wait or try again.'), 12000);
      import('./modules/app.js?v=starlight3').then(() => { loaded = true; }).catch(error => {
        clearTimeout(timer);
        console.error(error);
        offerRetry('HC Club couldn’t start. Check your connection and try again.');
      });
    })();
