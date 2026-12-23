(function () {
      try {
        var raw = localStorage.getItem('volatileshop_cached_bg_v1');
        if (!raw) return;
        var bg = JSON.parse(raw);
        if (!bg || !bg.imageUrl) return;
        var parsed = new URL(String(bg.imageUrl).trim());
        if (parsed.protocol !== 'https:' || parsed.username || parsed.password) return;

        var layer = document.getElementById('siteBackgroundLayer');
        var img = document.getElementById('siteBackgroundImg');
        var scrim = document.getElementById('siteBackgroundScrim');
        if (!layer || !img || !scrim) return;

        var blur = Number(bg.blurPx || 0);
        var brightness = Number(bg.brightness != null ? bg.brightness : 92);
        var contrast = Number(bg.contrast != null ? bg.contrast : 105);
        var saturate = Number(bg.saturate != null ? bg.saturate : 105);

        img.style.objectPosition = (bg.focusX != null ? bg.focusX : 50) + '% ' + (bg.focusY != null ? bg.focusY : 50) + '%';
        img.style.filter = 'blur(' + blur + 'px) brightness(' + brightness + '%) contrast(' + contrast + '%) saturate(' + saturate + '%)';
        scrim.style.opacity = String(Number(bg.overlayOpacity != null ? bg.overlayOpacity : 58) / 100);

        var reveal = function () { img.style.opacity = '1'; };
        img.addEventListener('load', reveal, { once: true });
        img.src = parsed.href;
        layer.classList.remove('hidden');
        if (img.complete && img.naturalWidth > 0) {
          reveal();
        }
      } catch (e) {}
    })();
