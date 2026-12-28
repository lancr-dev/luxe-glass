(() => {
  'use strict';

  const root = document.documentElement;
  const mobileViewport = window.matchMedia('(max-width: 62rem)');

  function initializeNavigation() {
    const header = document.querySelector('[data-header]');
    const menuButton = document.querySelector('[data-menu-toggle]');
    const navigation = document.querySelector('[data-navigation]');

    if (!header || !menuButton || !navigation) return;

    const links = [...navigation.querySelectorAll('a[href^="#"]')];
    const sidebar = document.querySelector('[data-mobile-menu]');
    const sidebarNavigation = document.querySelector(
      '[data-sidebar-navigation]',
    );
    const closeButton = document.querySelector('[data-menu-close]');
    const navigationHome = navigation.parentElement;
    const supportsSidebar = Boolean(
      sidebar &&
      sidebarNavigation &&
      closeButton &&
      typeof sidebar.showModal === 'function',
    );

    function synchronizeMenuState() {
      const open = Boolean(sidebar?.open);
      menuButton.setAttribute('aria-expanded', String(open));
      root.classList.toggle('menu-open', open);
    }

    function closeMenu(restoreFocus = true) {
      if (!sidebar?.open) return;

      sidebar.close();
      synchronizeMenuState();

      if (restoreFocus && mobileViewport.matches) {
        menuButton.focus({ preventScroll: true });
      }
    }

    function synchronizeViewport() {
      const focusInNavigation = navigation.contains(document.activeElement);
      const focusInSidebar = sidebar?.contains(document.activeElement);
      const focusOnMenu = document.activeElement === menuButton;
      closeMenu(false);

      if (mobileViewport.matches && supportsSidebar) {
        menuButton.hidden = false;
        sidebarNavigation.append(navigation);

        if (focusInNavigation || focusInSidebar) {
          menuButton.focus({ preventScroll: true });
        }
      } else {
        navigationHome.append(navigation);

        if (focusInSidebar || focusOnMenu) {
          links[0]?.focus({ preventScroll: true });
        }

        menuButton.hidden = true;
      }

      updateHeader();
    }

    menuButton.addEventListener('click', () => {
      if (!mobileViewport.matches || !supportsSidebar) return;

      sidebar.showModal();
      synchronizeMenuState();
      closeButton.focus({ preventScroll: true });
    });

    if (supportsSidebar) {
      closeButton.addEventListener('click', () => closeMenu());
      sidebar.addEventListener('cancel', (event) => {
        event.preventDefault();
        closeMenu();
      });
      sidebar.addEventListener('close', synchronizeMenuState);
      sidebar.addEventListener('click', (event) => {
        if (event.target !== sidebar) return;

        const bounds = sidebar.getBoundingClientRect();
        const outside =
          event.clientX < bounds.left ||
          event.clientX > bounds.right ||
          event.clientY < bounds.top ||
          event.clientY > bounds.bottom;

        if (outside) closeMenu();
      });
    }

    navigation.addEventListener('click', (event) => {
      const link = event.target.closest('a[href^="#"]');

      if (
        !link ||
        !sidebar?.open ||
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;

      const target = document.getElementById(link.hash.slice(1));
      if (!target) return;

      closeMenu(false);
      const addedTabIndex = !target.hasAttribute('tabindex');
      if (addedTabIndex) target.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });
      if (addedTabIndex) {
        target.addEventListener(
          'blur',
          () => target.removeAttribute('tabindex'),
          { once: true },
        );
      }
    });

    function updateHeader() {
      header.dataset.scrolled = String(window.scrollY > 16);
      root.style.scrollPaddingBlockStart = `${header.offsetHeight + 16}px`;
    }

    let scrollFrame = null;

    window.addEventListener(
      'scroll',
      () => {
        if (scrollFrame !== null) return;

        scrollFrame = window.requestAnimationFrame(() => {
          scrollFrame = null;

          const scrolled = String(window.scrollY > 16);

          if (header.dataset.scrolled !== scrolled) {
            header.dataset.scrolled = scrolled;
          }
        });
      },
      { passive: true },
    );

    if ('ResizeObserver' in window) {
      const observer = new ResizeObserver(updateHeader);
      observer.observe(header);
    } else {
      window.addEventListener('resize', updateHeader);
    }

    mobileViewport.addEventListener('change', synchronizeViewport);
    window.addEventListener('pageshow', synchronizeViewport);

    synchronizeViewport();

    function markCurrentSection(id) {
      for (const link of links) {
        if (link.hash === `#${id}`) {
          link.setAttribute('aria-current', 'location');
        } else {
          link.removeAttribute('aria-current');
        }
      }
    }

    if ('IntersectionObserver' in window) {
      const sections = [...document.querySelectorAll('main > section[id]')];
      const intersecting = new Set();
      let observer;
      let observedHeight = 0;

      function updateCurrentSection(entries) {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            intersecting.add(entry.target);
          } else {
            intersecting.delete(entry.target);
          }
        }

        const current = [...sections]
          .reverse()
          .find((section) => intersecting.has(section));

        markCurrentSection(current?.id ?? '');
      }

      function observeReadingPosition() {
        if (observedHeight === window.innerHeight) return;

        observedHeight = window.innerHeight;
        observer?.disconnect();
        intersecting.clear();

        const top = Math.round(observedHeight * 0.22);
        const bottom = Math.max(0, observedHeight - top - 1);

        observer = new IntersectionObserver(updateCurrentSection, {
          rootMargin: `-${top}px 0px -${bottom}px 0px`,
          threshold: 0,
        });

        sections.forEach((section) => observer.observe(section));
      }

      window.addEventListener('resize', observeReadingPosition);
      observeReadingPosition();
    } else {
      const markHash = () => {
        markCurrentSection(window.location.hash.slice(1) || 'home');
      };

      window.addEventListener('hashchange', markHash);
      markHash();
    }
  }

  function initializeGlassPreview() {
    const form = document.querySelector('[data-studio-form]');
    const controls = document.querySelector('[data-studio-controls]');
    const preview = document.querySelector('[data-preview]');
    const blur = document.getElementById('glass-blur');
    const opacity = document.getElementById('glass-opacity');
    const blurOutput = document.getElementById('blur-value');
    const opacityOutput = document.getElementById('opacity-value');
    const sceneLabel = document.querySelector('[data-scene-label]');
    const comparison = document.querySelector('[data-solid-preview]');
    const status = document.querySelector('[data-studio-status]');
    const preferenceNotice = document.querySelector(
      '[data-transparency-notice]',
    );
    const fallbackNotice = document.querySelector('[data-blur-notice]');

    const requiredElements = [
      form,
      controls,
      preview,
      blur,
      opacity,
      blurOutput,
      opacityOutput,
      comparison,
      status,
      preferenceNotice,
      fallbackNotice,
    ];

    if (!requiredElements.every(Boolean)) return;

    const sceneNames = new Map([
      ['blue', 'Blue'],
      ['teal', 'Teal'],
      ['plum', 'Plum'],
    ]);

    const systemPreferences = [
      window.matchMedia('(prefers-reduced-transparency: reduce)'),
      window.matchMedia('(prefers-contrast: more)'),
      window.matchMedia('(forced-colors: active)'),
    ];

    const supportsBlur = Boolean(
      window.CSS?.supports &&
      (window.CSS.supports('backdrop-filter', 'blur(1px)') ||
        window.CSS.supports('-webkit-backdrop-filter', 'blur(1px)')),
    );

    function boundedValue(input, minimum, maximum, fallback) {
      const number = input.valueAsNumber;

      return Number.isFinite(number)
        ? Math.min(maximum, Math.max(minimum, number))
        : fallback;
    }

    function render(announce = false) {
      const systemPrefersSolid = systemPreferences.some(
        (query) => query.matches,
      );

      const forcedSolid = systemPrefersSolid || !supportsBlur;
      const previewSolid = forcedSolid || comparison.checked;

      const selected = form.querySelector('input[name="scene"]:checked');
      const scene = sceneNames.has(selected?.value) ? selected.value : 'blue';

      const blurValue = boundedValue(blur, 0, 32, 18);
      const opacityValue = boundedValue(opacity, 35, 95, 58);

      preview.dataset.scene = scene;
      preview.dataset.surface = previewSolid ? 'solid' : 'glass';

      if (sceneLabel) {
        sceneLabel.textContent = sceneNames.get(scene);
      }

      preview.style.setProperty('--preview-blur', `${blurValue}px`);
      preview.style.setProperty(
        '--preview-opacity',
        String(opacityValue / 100),
      );

      blurOutput.value = `${blurValue} px`;
      opacityOutput.value = `${opacityValue}%`;

      blur.setAttribute('aria-valuetext', `${blurValue} pixels`);
      opacity.setAttribute('aria-valuetext', `${opacityValue} percent`);

      blur.style.setProperty(
        '--range-progress',
        `${((blurValue / 32) * 100).toFixed(1)}%`,
      );
      opacity.style.setProperty(
        '--range-progress',
        `${(((opacityValue - 35) / 60) * 100).toFixed(1)}%`,
      );

      blur.disabled = previewSolid;
      opacity.disabled = previewSolid;
      comparison.disabled = forcedSolid;

      preferenceNotice.hidden = !supportsBlur || !systemPrefersSolid;
      fallbackNotice.hidden = supportsBlur;

      const summary = `${sceneNames.get(scene)} background. ${
        previewSolid
          ? 'Solid card.'
          : `Glass card, ${blurValue} pixels blur, ${opacityValue}% tint.`
      }`;

      if (announce) {
        status.textContent = summary;
      }

      return summary;
    }

    blurOutput.setAttribute('aria-live', 'off');
    opacityOutput.setAttribute('aria-live', 'off');

    form.addEventListener('input', () => render());
    form.addEventListener('change', () => render(true));

    form.addEventListener('submit', (event) => {
      event.preventDefault();
    });

    form.addEventListener('reset', (event) => {
      window.setTimeout(() => {
        if (!event.defaultPrevented) {
          status.textContent = `Preview reset. ${render()}`;
        }
      }, 0);
    });

    systemPreferences.forEach((query) => {
      query.addEventListener('change', () => render(true));
    });

    window.addEventListener('pageshow', () => render());

    render();
    controls.disabled = false;
  }

  function initializeBriefCopy() {
    const button = document.querySelector('[data-copy-brief]');
    const brief = document.getElementById('project-brief');
    const status = document.querySelector('[data-copy-status]');

    if (!button || !brief || !status) return;

    let resetTimer = null;

    function resetButtonLabel() {
      if (resetTimer !== null) {
        window.clearTimeout(resetTimer);
        resetTimer = null;
      }
      delete button.dataset.copied;
      button.textContent = 'Copy message';
    }

    function selectForManualCopy() {
      brief.focus();
      brief.select();
      brief.setSelectionRange(0, brief.value.length);

      status.textContent =
        'Text selected. Press Ctrl+C or Command+C to copy.';
    }

    brief.addEventListener('input', () => {
      status.textContent = '';
      resetButtonLabel();
    });

    button.addEventListener('click', async () => {
      if (button.disabled) return;

      const text = brief.value;

      if (!text.trim()) {
        status.textContent = 'Write a message before copying.';
        brief.focus();
        return;
      }

      if (!window.isSecureContext || !navigator.clipboard?.writeText) {
        selectForManualCopy();
        return;
      }

      resetButtonLabel();
      button.disabled = true;
      button.setAttribute('aria-busy', 'true');
      button.textContent = 'Copying…';
      status.textContent = '';

      try {
        await navigator.clipboard.writeText(text);

        if (brief.value === text) {
          button.dataset.copied = 'true';
          button.textContent = 'Copied';
          status.textContent = 'Message copied. Paste it in your chat with Lance.';
          resetTimer = window.setTimeout(resetButtonLabel, 2200);
        } else {
          button.textContent = 'Copy message';
          status.textContent =
            'Your earlier note was copied. Copy again to include your edits.';
        }
      } catch {
        button.textContent = 'Copy message';
        selectForManualCopy();
      } finally {
        button.disabled = false;
        button.removeAttribute('aria-busy');
      }
    });

    button.hidden = false;
  }

  function initializeMotion() {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    const revealItems = [...document.querySelectorAll('[data-reveal]')];

    document.querySelectorAll('[data-reveal-group]').forEach((group) => {
      const items = [...group.querySelectorAll('[data-reveal]')];

      items.forEach((item, index) => {
        if (item.hasAttribute('data-reveal-delay')) return;

        item.style.setProperty(
          '--reveal-delay',
          `${Math.min(index, 6) * 55}ms`,
        );
      });
    });

    document.querySelectorAll('[data-reveal-delay]').forEach((item) => {
      const delay = Number.parseInt(item.dataset.revealDelay, 10);

      if (Number.isFinite(delay)) {
        item.style.setProperty('--reveal-delay', `${delay}ms`);
      }
    });

    root.classList.add('is-reveal-ready');

    function revealAll() {
      revealItems.forEach((item) => item.classList.add('is-revealed'));
    }

    let revealObserver = null;

    if (!('IntersectionObserver' in window) || reduceMotion.matches) {
      revealAll();
    } else {
      revealObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;

            entry.target.classList.add('is-revealed');
            revealObserver.unobserve(entry.target);
          });
        },
        { rootMargin: '0px 0px -6% 0px', threshold: 0.05 },
      );

      revealItems.forEach((item) => revealObserver.observe(item));
    }

    const heroScene = document.querySelector('.orbital-scene');
    let scrollFrame = null;

    function renderScroll() {
      scrollFrame = null;

      const maxScroll =
        document.documentElement.scrollHeight - window.innerHeight;
      const value =
        maxScroll > 0
          ? Math.min(1, Math.max(0, window.scrollY / maxScroll))
          : 0;

      if (value >= 0.99) {
        revealAll();
      }

      if (heroScene && !reduceMotion.matches) {
        const drift = Math.min(28, Math.max(0, window.scrollY) * 0.04);
        heroScene.style.setProperty('--hero-drift', drift.toFixed(2));
      }
    }

    function requestScrollRender() {
      if (scrollFrame !== null) return;
      scrollFrame = window.requestAnimationFrame(renderScroll);
    }

    renderScroll();
    window.addEventListener('scroll', requestScrollRender, { passive: true });
    window.addEventListener('resize', requestScrollRender);

    // Subtle light sheen across interactive glass panels.
    document.querySelectorAll('[data-glint]').forEach((element) => {
      element.addEventListener(
        'pointermove',
        (event) => {
          if (!finePointer.matches || reduceMotion.matches) return;

          const bounds = element.getBoundingClientRect();

          if (!bounds.width || !bounds.height) return;

          const x = ((event.clientX - bounds.left) / bounds.width) * 100;
          const y = ((event.clientY - bounds.top) / bounds.height) * 100;

          element.style.setProperty('--glint-x', `${x.toFixed(2)}%`);
          element.style.setProperty('--glint-y', `${y.toFixed(2)}%`);
        },
        { passive: true },
      );
    });

    // Gentle pointer parallax inside the hero and preview scenes.
    document.querySelectorAll('[data-tilt-scene]').forEach((scene) => {
      let frame = null;
      let pointerX = 0;
      let pointerY = 0;

      function resetScene() {
        if (frame !== null) {
          window.cancelAnimationFrame(frame);
          frame = null;
        }

        scene.style.setProperty('--scene-x', '0');
        scene.style.setProperty('--scene-y', '0');
      }

      scene.addEventListener(
        'pointermove',
        (event) => {
          if (!finePointer.matches || reduceMotion.matches) return;

          pointerX = event.clientX;
          pointerY = event.clientY;

          if (frame !== null) return;

          frame = window.requestAnimationFrame(() => {
            frame = null;
            const bounds = scene.getBoundingClientRect();

            if (!bounds.width || !bounds.height) return;

            scene.style.setProperty(
              '--scene-x',
              ((pointerX - bounds.left) / bounds.width - 0.5).toFixed(3),
            );
            scene.style.setProperty(
              '--scene-y',
              ((pointerY - bounds.top) / bounds.height - 0.5).toFixed(3),
            );
          });
        },
        { passive: true },
      );

      scene.addEventListener('pointerleave', resetScene);
      scene.addEventListener('pointercancel', resetScene);
    });

    reduceMotion.addEventListener('change', (event) => {
      if (!event.matches) return;

      revealObserver?.disconnect();
      revealAll();
      heroScene?.style.setProperty('--hero-drift', '0');
    });
  }

  initializeGlassPreview();
  initializeNavigation();
  initializeBriefCopy();
  initializeMotion();
})();
