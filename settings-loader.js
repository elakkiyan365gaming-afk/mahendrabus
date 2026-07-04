/* ══════════════════════════════════════════════════════
   MAHENDRA BUS PASS — UNIVERSAL SETTINGS LOADER v6.3
   Include as <script src="settings-loader.js"></script>
   before </body> on ALL pages.

   v6.3 additions:
     • Professional White theme  — light bg, blue accents, no glows
     • Professional Black theme  — mono palette, subtle shadows
     • System theme              — OS prefers-color-scheme, auto light/dark
     • Full Shared Sync          — syncAllPages() in settings.html

   Pages covered (all 10):
     dashboard · admin · students · students_form
     buses · boarding · fee-bill · incharge
     pass-checker · signature
══════════════════════════════════════════════════════ */

(function () {
  'use strict';

  const STORAGE_KEY = 'mbp_v6';

  /* ── Detect current page ── */
  function getCurrentPage() {
    var path = window.location.pathname.split('/').pop() || 'dashboard.html';
    var map = {
      'dashboard.html':    'dashboard',
      'admin.html':        'admin',
      'students.html':     'students',
      'students_form.html':'stuform',
      'buses.html':        'buses',
      'fee-bill.html':     'fees',
      'incharge.html':     'incharge',
      'pass-checker.html': 'passchecker',
      'signature.html':    'signature',
      'settings.html':     'settings',
    };
    return map[path] !== undefined ? map[path] : null;
  }

  /* ── Load settings ── */
  function getSettings() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  /* ── Inject a <style> tag ── */
  function addStyle(css) {
    var el = document.createElement('style');
    el.textContent = css;
    document.head.appendChild(el);
  }

  /* ── Hex → "R,G,B" string ── */
  function hexToRgb(hex) {
    var r = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    if (!r) return null;
    return parseInt(r[1], 16) + ',' + parseInt(r[2], 16) + ',' + parseInt(r[3], 16);
  }

  /* ── Lighten/darken hex ── */
  function shadeColor(hex, pct) {
    try {
      hex = hex.replace('#', '');
      var num = parseInt(hex, 16);
      var r = Math.min(255, Math.max(0, ((num >> 16) & 0xff) + pct));
      var g = Math.min(255, Math.max(0, ((num >>  8) & 0xff) + pct));
      var b = Math.min(255, Math.max(0,  (num        & 0xff) + pct));
      return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
    } catch(e) { return '#' + hex; }
  }

  /* ── DOM-ready helper ── */
  function onReady(fn) {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', fn);
    } else { fn(); }
  }

  /* ── Hide element by ID ── */
  function hideId(id) {
    var el = document.getElementById(id);
    if (el) el.style.display = 'none';
  }

  /* ════════════════════════════════════════════════
     GLOBAL CSS VARIABLES
  ════════════════════════════════════════════════ */
  function applyGlobalCSS(s) {
    if (!s || !s.global) return;
    var g = s.global;
    var root = document.documentElement;
    var set = function(k, v) { if (v) root.style.setProperty(k, v); };

    /* ── System colour scheme: apply before anything else ── */
    if (g.theme === 'system') {
      document.documentElement.classList.add('mbp-system-theme');
      var dark = window.matchMedia && window.matchMedia('(prefers-color-scheme:dark)').matches;
      if (dark) {
        set('--bg','#0a0a0a'); set('--bg2','#141414'); set('--bg3','#1c1c1c');
        set('--surface','#141414'); set('--surface2','#1c1c1c'); set('--surface3','#242424');
        set('--border','#2a2a2a'); set('--border2','#383838'); set('--border3','#484848');
        set('--neon','#e8e8e8'); set('--neon2','#b0b0b0'); set('--neon3','#888888');
        set('--text','#f4f4f4'); set('--text2','#b0b0b0'); set('--text3','#707070');
        set('--neon-rgb','232,232,232');
        set('--neon-dim','rgba(232,232,232,0.07)');
        set('--neon-glow','0 0 12px rgba(232,232,232,0.3)');
        set('--shadow-neon','0 0 20px rgba(232,232,232,0.15)');
      } else {
        set('--bg','#f8f9fa'); set('--bg2','#f0f2f5'); set('--bg3','#e8eaed');
        set('--surface','#ffffff'); set('--surface2','#f8f9fa'); set('--surface3','#f0f2f5');
        set('--border','#d0d5dd'); set('--border2','#b8bfcb'); set('--border3','#9aa3b2');
        set('--neon','#0055cc'); set('--neon2','#6600cc'); set('--neon3','#cc0044');
        set('--text','#111827'); set('--text2','#374151'); set('--text3','#6b7280');
        set('--neon-rgb','0,85,204');
        set('--neon-dim','rgba(0,85,204,0.07)');
        set('--neon-glow','0 0 8px rgba(0,85,204,0.25)');
        set('--shadow-neon','0 0 16px rgba(0,85,204,0.12)');
        addStyle('body::before,body::after{display:none!important}');
        addStyle('.site-header::before,.site-header::after{display:none!important}');
        addStyle('.site-header{border-bottom:1px solid #d0d5dd!important;background:#fff!important}');
        addStyle('.brand-name{-webkit-text-fill-color:#0055cc!important;background:none!important;filter:none!important}');
      }
      /* Common system-theme: no animations on bg */
      if (!dark) addStyle('body{background:#f8f9fa!important}');
    }

    set('--neon',    g.neon);   set('--neon2',   g.neon2);  set('--neon3',  g.neon3);
    set('--green',   g.green);  set('--green2',  g.green);
    set('--amber',   g.amber);  set('--amber2',  g.amber);
    set('--red',     g.red);    set('--red2',    g.red);
    set('--bg',      g.bg);     set('--surface', g.surface);
    set('--border',  g.border); set('--text',    g.text);

    /* Professional White theme — suppress glows and animations */
    if (g.theme === 'white') {
      addStyle('body::before,body::after{display:none!important}');
      addStyle('.site-header::before,.site-header::after{display:none!important}');
      addStyle('.site-header{border-bottom:2px solid #d0d5dd!important;background:#fff!important;backdrop-filter:none!important}');
      addStyle('.brand-name{-webkit-text-fill-color:#0055cc!important;background:none!important;filter:none!important;animation:none!important}');
      addStyle('body{background:#f8f9fa!important}');
      addStyle('.card,.stat-card{box-shadow:0 1px 4px rgba(0,0,0,0.08)!important}');
      addStyle('.card:hover,.stat-card:hover{box-shadow:0 4px 16px rgba(0,0,0,0.1)!important}');
      addStyle('--neon-glow:0 0 8px rgba(0,85,204,0.2)');
      set('--text','#111827'); set('--text2','#374151'); set('--text3','#6b7280');
      set('--neon-rgb','0,85,204');
      set('--neon-dim','rgba(0,85,204,0.07)');
      root.style.setProperty('--neon-glow','0 0 8px rgba(0,85,204,0.25)');
      root.style.setProperty('--shadow-neon','0 0 16px rgba(0,85,204,0.12)');
    }

    /* Professional Black theme — subtle mono glows */
    if (g.theme === 'black') {
      set('--text','#f4f4f4'); set('--text2','#b0b0b0'); set('--text3','#707070');
      set('--neon-rgb','232,232,232');
      root.style.setProperty('--neon-glow','0 0 12px rgba(232,232,232,0.25)');
      root.style.setProperty('--shadow-neon','0 0 20px rgba(232,232,232,0.12)');
      addStyle('.brand-name{-webkit-text-fill-color:#e8e8e8!important;background:none!important;filter:none!important;animation:none!important}');
      addStyle('.site-header::before,.site-header::after{display:none!important}');
      addStyle('.site-header{border-bottom:1px solid #2a2a2a!important}');
    }

    if (g.bg)      { set('--bg2', shadeColor(g.bg,  5));      set('--bg3', shadeColor(g.bg, 10)); }
    if (g.surface) { set('--surface2', shadeColor(g.surface, 6)); set('--surface3', shadeColor(g.surface, 12)); }
    if (g.border)  { set('--border2', shadeColor(g.border, 10));  set('--border3', shadeColor(g.border, 18)); }

    var rgb = g.neon ? hexToRgb(g.neon) : null;
    if (g.neon && g.theme !== 'white' && g.theme !== 'black' && g.theme !== 'system') {
      if (rgb) {
        root.style.setProperty('--neon-rgb',    rgb);
        root.style.setProperty('--neon-dim',    'rgba(' + rgb + ',0.07)');
        root.style.setProperty('--neon-glow',   '0 0 24px rgba(' + rgb + ',0.6), 0 0 60px rgba(' + rgb + ',0.2)');
        root.style.setProperty('--shadow-neon', '0 0 30px rgba(' + rgb + ',0.4), 0 0 80px rgba(' + rgb + ',0.1)');
      }
    } else if (g.neon) {
      if (rgb) root.style.setProperty('--neon-rgb', rgb);
    }
    if (g.neon2) { var rgb2 = hexToRgb(g.neon2); if (rgb2) root.style.setProperty('--neon2-rgb', rgb2); }

    /* ── Sync --rainbow to live neon palette ── */
    (function syncRainbow() {
      var n1 = g.neon  || '#00f0ff';
      var n2 = g.neon2 || '#cc00ff';
      var n3 = g.neon3 || '#ff0088';
      var gn = g.green || '#00ff77';
      var am = g.amber || '#ffee00';
      root.style.setProperty('--rainbow',
        'linear-gradient(90deg,' + n3 + ',' + shadeColor(n3,30) + ',' + am + ',' + gn + ',' + n1 + ',#3333ff,' + n2 + ',' + n3 + ')');
    })();
    (function syncBtnSolid() {
      var neon = g.neon || '#00f0ff';
      var neonDark = shadeColor(neon, -30);
      var rgb3 = hexToRgb(neon);
      var glowRgb = rgb3 || '0,240,255';
      /* Determine text colour: black for bright colours, white for dark */
      var rr = parseInt(neon.replace('#','').substring(0,2),16)||0;
      var gg = parseInt(neon.replace('#','').substring(2,4),16)||0;
      var bb = parseInt(neon.replace('#','').substring(4,6),16)||0;
      var lum = (0.299*rr + 0.587*gg + 0.114*bb);
      var txtCol = lum > 140 ? '#000' : '#fff';
      addStyle(
        '.btn-solid,.btn-add-fee,.check-btn,.btn-scan{' +
          'background:linear-gradient(135deg,' + neonDark + ',' + neon + ')!important;' +
          'background-size:100% 100%!important;' +
          'color:' + txtCol + '!important;' +
          'animation:none!important;' +
          'box-shadow:0 0 24px rgba(' + glowRgb + ',0.35),0 4px 14px rgba(0,0,0,0.5)!important;' +
        '}' +
        '.btn-solid:hover,.btn-add-fee:hover,.check-btn:hover,.btn-scan:hover{' +
          'background:linear-gradient(135deg,' + neon + ',' + neonDark + ')!important;' +
          'box-shadow:0 0 44px rgba(' + glowRgb + ',0.6),0 0 90px rgba(' + glowRgb + ',0.2)!important;' +
          'transform:translateY(-2px) scale(1.02)!important;' +
        '}'
      );
    })();

    if (g.hh)  root.style.setProperty('--header-h', g.hh + 'px');
    if (g.hhm) root.style.setProperty('--header-mob', g.hhm + 'px');
    if (g.rad) {
      root.style.setProperty('--radius',    g.rad + 'px');
      root.style.setProperty('--radius-lg', (g.rad + 4) + 'px');
      root.style.setProperty('--radius-xl', (g.rad + 10) + 'px');
    }
    if (g.fs  && g.fs  !== 14)   addStyle('body { font-size: ' + g.fs + 'px !important }');
    if (g.mw  && g.mw  !== 1320) addStyle('main, .main-wrap, .header-inner { max-width: ' + g.mw + 'px !important }');
    if (g.cp  && g.cp  !== 22)   addStyle('main, .main-wrap { padding-left: ' + g.cp + 'px !important; padding-right: ' + g.cp + 'px !important }');
    /* ── NEW: header padding ── */
    if (g.headPadH && g.headPadH !== 20) addStyle('.header-inner { padding-left: ' + g.headPadH + 'px !important; padding-right: ' + g.headPadH + 'px !important }');
    /* ── NEW: page title box model ── */
    if (g.titleFs  && g.titleFs  !== 22) addStyle('.page-title { font-size: '      + g.titleFs  + 'px !important }');
    if (g.titleSpc && g.titleSpc !== 3)  addStyle('.page-title { letter-spacing: ' + g.titleSpc + 'px !important }');
    if (g.titleMb  && g.titleMb  !== 4)  addStyle('.page-title { margin-bottom: '  + g.titleMb  + 'px !important }');
    if (g.subFs    && g.subFs    !== 11) addStyle('.page-sub   { font-size: '      + g.subFs    + 'px !important }');
    if (g.subMb    && g.subMb    !== 14) addStyle('.page-sub   { margin-bottom: '  + g.subMb    + 'px !important }');
    /* ── NEW: card/section sizing ── */
    if (g.cg && g.cg !== 16) addStyle('.card, .s-panel, .stat-card { gap: ' + g.cg + 'px !important }');
    if (g.sg && g.sg !== 16) addStyle('.two-col, .three-col, .stat-grid, .console-layout { gap: ' + g.sg + 'px !important }');
    /* pm (page margin) is handled via --set-main-pad CSS var; cp covers main padding */
    /* ── NEW: text colors ── */
    if (g.titleCol) addStyle('.page-title { color: ' + g.titleCol + ' !important; -webkit-text-fill-color: ' + g.titleCol + ' !important; background: none !important; animation: none !important; filter: none !important }');
    if (g.subCol)   addStyle('.page-sub   { color: ' + g.subCol   + ' !important }');
    if (g.headCol)  addStyle('.card-title, .card-title span, .s-panel-title { color: ' + g.headCol + ' !important; -webkit-text-fill-color: ' + g.headCol + ' !important; background: none !important; animation: none !important; filter: none !important }');
    if (g.bodyCol)  { set('--text',  g.bodyCol); }
    if (g.text2Col) { set('--text2', g.text2Col); }
    if (g.text3Col) { set('--text3', g.text3Col); }

    if (g.grid  === false) addStyle('body::before { display:none !important }');
    if (g.orbs  === false) addStyle('body::after { opacity:0 !important; animation:none !important }');
    if (g.rb    === false) addStyle('.brand-name,.brand-icon,.site-header::before,.site-header::after,.nav-link,.nav-link span,.card::before,.btn-solid,.mob-nav::before,.ham-menu::before,.mob-nav-link{animation:none!important}.brand-name{background:var(--neon)!important;-webkit-background-clip:text!important;background-clip:text!important}');
    if (g.pa    === false) addStyle('main, .main-wrap { animation: none !important; opacity: 1 !important }');
    if (g.hg    === false) addStyle('.card:hover, .stat-card:hover { box-shadow: none !important; animation: none !important }');
    if (g.mobnav=== false) { addStyle('.mob-nav { display: none !important }'); addStyle('main { padding-bottom: calc(var(--footer-h) + 24px) !important }'); }

    /* ── Desktop footer controls ── */
    if (g.deskfoot === false) {
      addStyle('#siteFooter { display: none !important }');
    } else {
      if (g.footH && g.footH !== 36) {
        addStyle('#siteFooter { height: ' + g.footH + 'px !important }');
        addStyle(':root { --footer-h: ' + g.footH + 'px }');
      }
      /* FIX F3: .is548 is students.html footer brand class — must target alongside .footer-brand */
      if (g.footFs && g.footFs !== 9) {
        addStyle('.footer-brand, .is548 { font-size: ' + g.footFs + 'px !important }');
      }
      if (g.footbrand) {
        onReady(function() {
          /* FIX F2: include .is548 (students.html class-based brand span) in selector */
          document.querySelectorAll('.footer-brand, .is548, #siteFooter [style*="letter-spacing"]').forEach(function(el) {
            if (el.closest('#siteFooter')) el.textContent = g.footbrand;
          });
        });
      }
      if (g.footbrandshow === false) {
        /* FIX F1: hide .is548 (students.html) alongside .footer-brand */
        addStyle('.footer-brand, .is548 { display: none !important }');
        onReady(function() {
          /* Also hide inline-style brand spans (admin, buses, dashboard, etc.) */
          var center = document.querySelector('#siteFooter span[style*="letter-spacing"]');
          if (center) center.style.display = 'none';
        });
      }
      if (g.footsheet === false) {
        onReady(function() {
          var left = document.querySelector('#siteFooter > div:first-child');
          if (left) left.style.display = 'none';
          ['driveIndicatorDot','driveIndicatorLabel','driveIndicatorSymbol'].forEach(function(id) {
            var el = document.getElementById(id);
            if (el) { var p = el.parentElement; if (p && p.closest('#siteFooter')) p.style.display = 'none'; }
          });
        });
      }
      if (g.footdrive === false) {
        onReady(function() {
          ['dashDriveDot','dashDriveLabel','dashDriveSymbol'].forEach(function(id) {
            var el = document.getElementById(id);
            if (el) { var p = el.parentElement; if (p) p.style.display = 'none'; }
          });
          var right = document.querySelector('#siteFooter > div:last-child');
          if (right) right.style.display = 'none';
        });
      }
    }

    if (g.rs && g.rs !== 4)   addStyle('.site-header::before,.site-header::after{animation-duration:' + g.rs + 's!important}.brand-name{animation-duration:' + g.rs + 's!important}.nav-link::before{animation-duration:' + g.rs + 's!important}');
    if (g.gs && g.gs !== 18)  addStyle('body::before { animation-duration: ' + g.gs + 's, 10s !important }');
    if (g.td && g.td !== 200) addStyle('*, *::before, *::after { transition-duration: ' + g.td + 'ms !important }');

    /* ── Sync mobile nav + site-header background to --bg ──
       These elements have hardcoded rgba(0,0,8,0.97) backgrounds.
       Whenever a custom bg colour is set we override them so all
       nav bars stay consistent with the chosen theme.             */
    if (g.bg) {
      var bgVal = g.bg;
      /* Parse bg hex → build rgba with high opacity for blur-glass effect */
      var bgRgb = hexToRgb(bgVal) || '0,0,8';
      var mobBg  = 'rgba(' + bgRgb + ',0.97)';
      var headBg = 'rgba(' + bgRgb + ',0.97)';
      addStyle(
        '.mob-nav{background:' + mobBg + '!important}' +
        '.mob-nav::after{background:' + mobBg + '!important}' +
        '.site-header{background:' + headBg + '!important}' +
        '.ham-menu{background:' + mobBg + '!important}'
      );
      /* Active link glow uses neon colour — also fix the hardcoded #00f0ff drop-shadow */
      if (g.neon) {
        var nRgb = hexToRgb(g.neon) || '0,240,255';
        addStyle(
          '.mob-nav-link.active,.mob-nav-link:hover{color:var(--neon)!important}' +
          '.mob-nav-link.active .mob-icon,.mob-nav-link:hover .mob-icon{filter:drop-shadow(0 0 5px var(--neon))!important}' +
          '.mob-nav-link:hover .nav-svg-icon svg,.mob-nav-link.active .nav-svg-icon svg{filter:drop-shadow(0 0 6px var(--neon)) drop-shadow(0 0 14px rgba(' + nRgb + ',0.5))!important;stroke:var(--neon)!important}' +
          '.mob-nav::before{box-shadow:0 0 12px rgba(' + nRgb + ',0.35)!important}'
        );
      }
    }

    /* ── Sync footer indicator dots/labels to neon colour ──
       The inline script in each page sets dot colours using --green/--red2.
       When neon is customised we override the "connected" state colour
       so SHEET / DRIVE dots follow the active theme neon.              */
    if (g.neon) {
      onReady(function() {
        var neon   = g.neon;
        var nRgb2  = hexToRgb(neon) || '0,240,255';
        var glow   = '0 0 8px ' + neon + ', 0 0 16px rgba(' + nRgb2 + ',0.4)';
        var colErr = (document.documentElement.style.getPropertyValue('--red2') || '').trim() || '#ff3366';

        /* Sheet indicator (left) */
        var url = '';
        try { url = localStorage.getItem('bus_sheet_url') || ''; } catch(x) {}
        var sheetOk = !!(url && url.trim());

        var dotIds   = ['driveIndicatorDot',  'dashDriveDot'];
        var lblIds   = ['driveIndicatorLabel', 'dashDriveLabel'];
        var symIds   = ['driveIndicatorSymbol','dashDriveSymbol'];

        /* Sheet side — left dots (driveIndicatorDot) */
        var sheetDotIds = ['driveIndicatorDot'];
        var sheetLblIds = ['driveIndicatorLabel'];
        var sheetSymIds = ['driveIndicatorSymbol'];

        sheetDotIds.forEach(function(id) {
          var el = document.getElementById(id);
          if (!el) return;
          if (sheetOk) { el.style.background = neon; el.style.boxShadow = glow; }
        });
        sheetLblIds.forEach(function(id) {
          var el = document.getElementById(id);
          if (el && sheetOk) el.style.color = neon;
        });
        sheetSymIds.forEach(function(id) {
          var el = document.getElementById(id);
          if (el && sheetOk) el.style.color = neon;
        });

        /* Drive side — right dots (dashDriveDot) */
        var driveOk = sheetOk; /* Drive connected state mirrors sheet for now */
        ['dashDriveDot'].forEach(function(id) {
          var el = document.getElementById(id);
          if (!el) return;
          if (driveOk) { el.style.background = neon; el.style.boxShadow = glow; }
        });
        ['dashDriveLabel','dashDriveSymbol'].forEach(function(id) {
          var el = document.getElementById(id);
          if (el && driveOk) el.style.color = neon;
        });

        /* Also sync footer brand text colour (class-based + inline-style spans) */
        document.querySelectorAll(
          '#siteFooter .footer-brand, #siteFooter .is548, #siteFooter span[style*="letter-spacing"]'
        ).forEach(function(el) {
          el.style.color = neon;
          el.style.webkitTextFillColor = neon;
          el.style.backgroundImage = 'none';
          el.style.backgroundClip  = 'unset';
          el.style.webkitBackgroundClip = 'unset';
          el.style.animation = 'none';
        });
      });
    }
  }

  /* ════════════════════════════════════════════════
     PER-PAGE COLOR OVERRIDES
  ════════════════════════════════════════════════ */
  function applyPageColors(s, pageId) {
    if (!pageId || !s || !s[pageId]) return;
    var ps = s[pageId];
    if (!ps.useCustom) return;
    var root = document.documentElement;

    if (ps.accentColor) {
      root.style.setProperty('--neon', ps.accentColor);
      var rgb = hexToRgb(ps.accentColor);
      if (rgb) {
        root.style.setProperty('--neon-rgb',    rgb);
        root.style.setProperty('--neon-dim',    'rgba(' + rgb + ',0.07)');
        root.style.setProperty('--neon-glow',   '0 0 24px rgba(' + rgb + ',0.6), 0 0 60px rgba(' + rgb + ',0.2)');
        root.style.setProperty('--shadow-neon', '0 0 30px rgba(' + rgb + ',0.4), 0 0 80px rgba(' + rgb + ',0.1)');
      }
    }
    if (ps.bgTint) {
      root.style.setProperty('--bg',  ps.bgTint);
      root.style.setProperty('--bg2', shadeColor(ps.bgTint,  5));
      root.style.setProperty('--bg3', shadeColor(ps.bgTint, 10));
    }
    if (ps.cardBorder) {
      root.style.setProperty('--border',  ps.cardBorder);
      root.style.setProperty('--border2', shadeColor(ps.cardBorder, 10));
      root.style.setProperty('--border3', shadeColor(ps.cardBorder, 20));
    }
    if (ps.headerAccent) {
      var ha = ps.headerAccent; var rgb3 = hexToRgb(ha);
      if (rgb3) addStyle('.site-header::after{background:' + ha + '!important;box-shadow:0 0 20px rgba(' + rgb3 + ',0.5)!important}.site-header::before{background:' + ha + '!important}');
    }
  }

  /* ════════════════════════════════════════════════
     PAGE HEADER CUSTOMISATION
  ════════════════════════════════════════════════ */
  function applyPageHeader(s, pageId) {
    if (!pageId || !s || !s[pageId]) return;
    var ps = s[pageId];
    var hasCustom = ps.headerTitle !== undefined || ps.headerSub !== undefined ||
                    ps.headerShowTitle !== undefined || ps.headerShowSub !== undefined ||
                    ps.headerTitleColor || ps.headerSubColor || ps.headerAlign ||
                    ps.headerTitleSize || ps.headerSubSize ||
                    ps.headerIcon !== undefined || ps.headerShowIcon !== undefined ||
                    ps.headerIconSize || ps.headerIconPos;
    if (!hasCustom) return;

    onReady(function() {
      var align   = ps.headerAlign   || 'left';
      var iconPos = ps.headerIconPos || 'before';
      var iconVal = ps.headerIcon    !== undefined ? ps.headerIcon : '';
      var showIcon= ps.headerShowIcon !== false;
      var iconSize= ps.headerIconSize || 24;

      document.querySelectorAll('.page-title').forEach(function(el) {
        var iconSpan = el.querySelector('.ph-icon-inject');
        if (!iconSpan && iconVal && showIcon) {
          iconSpan = document.createElement('span');
          iconSpan.className = 'ph-icon-inject';
          iconSpan.style.cssText = 'font-size:' + iconSize + 'px;vertical-align:middle;margin-right:8px;line-height:1';
          if (iconPos === 'after') { iconSpan.style.marginRight = '0'; iconSpan.style.marginLeft = '8px'; }
        }
        var titleText = ps.headerTitle !== undefined && ps.headerTitle !== '' ? ps.headerTitle : el.textContent.trim();
        el.textContent = titleText;
        if (iconVal && showIcon && iconSpan) {
          iconSpan.textContent = iconVal; iconSpan.style.fontSize = iconSize + 'px';
          if (iconPos === 'after') el.appendChild(iconSpan);
          else el.insertBefore(iconSpan, el.firstChild);
        }
        if (ps.headerTitleColor) el.style.setProperty('color', ps.headerTitleColor, 'important');
        if (ps.headerTitleSize)  el.style.setProperty('font-size', ps.headerTitleSize + 'px', 'important');
        if (align) el.style.setProperty('text-align', align, 'important');
        if (ps.headerShowTitle === false) el.style.setProperty('display', 'none', 'important');
        else el.style.removeProperty('display');
      });

      if (iconPos === 'above' && iconVal && showIcon) {
        document.querySelectorAll('.page-title').forEach(function(el) {
          var inline = el.querySelector('.ph-icon-inject'); if (inline) inline.remove();
          var aboveId = 'ph-above-' + pageId;
          if (!document.getElementById(aboveId)) {
            var abv = document.createElement('div'); abv.id = aboveId;
            abv.style.cssText = 'font-size:' + iconSize + 'px;line-height:1;margin-bottom:4px;text-align:' + align;
            abv.textContent = iconVal; el.parentNode.insertBefore(abv, el);
          }
        });
      }

      document.querySelectorAll('.page-sub').forEach(function(el) {
        if (ps.headerSub !== undefined && ps.headerSub !== '') el.textContent = ps.headerSub;
        if (ps.headerSubColor) el.style.setProperty('color', ps.headerSubColor, 'important');
        if (ps.headerSubSize)  el.style.setProperty('font-size', ps.headerSubSize + 'px', 'important');
        if (align) el.style.setProperty('text-align', align, 'important');
        if (ps.headerShowSub === false) el.style.setProperty('display', 'none', 'important');
        else el.style.removeProperty('display');
      });

      document.querySelectorAll('.page-header-row').forEach(function(el) {
        if (align === 'center') { el.style.setProperty('justify-content', 'center', 'important'); el.style.setProperty('text-align', 'center', 'important'); }
        else if (align === 'right') { el.style.setProperty('justify-content', 'flex-end', 'important'); el.style.setProperty('text-align', 'right', 'important'); }
        else { el.style.removeProperty('justify-content'); el.style.removeProperty('text-align'); }
      });
    });
  }

  /* ════════════════════════════════════════════════
     BRANDING
  ════════════════════════════════════════════════ */
  function applyBranding(s) {
    if (!s || !s.global) return;
    var g = s.global;
    onReady(function() {
      if (g.name) document.querySelectorAll('.brand-name').forEach(function(el) { el.textContent = g.name; });
      if (g.sub)  document.querySelectorAll('.brand-sub').forEach(function(el)  { el.textContent = g.sub; });
      /* Brand icon: prefer uploaded image, then emoji */
      if (g.iconImg) {
        document.querySelectorAll('.brand-icon').forEach(function(el) {
          el.innerHTML = '<img src="' + g.iconImg + '" style="width:24px;height:24px;object-fit:contain;border-radius:4px" alt="icon">';
        });
      } else if (g.icon) {
        /* Replace SVG with emoji — works even when brand-icon contains SVG */
        document.querySelectorAll('.brand-icon').forEach(function(el) {
          el.innerHTML = '<span style="font-size:20px;line-height:1;display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px">' + g.icon + '</span>';
        });
      }
      if (g.title && document.title) {
        var parts = document.title.split('—');
        document.title = parts.length > 1 ? g.title + ' — ' + parts[parts.length - 1].trim() : g.title;
      }
    });
  }

  /* ════════════════════════════════════════════════
     NAV SETTINGS
  ════════════════════════════════════════════════ */
  function applyNavSettings(s) {
    if (!s || !s.global) return;
    var g = s.global;
    onReady(function() {
      if (g.ni === false) addStyle('.nav-link > span:first-child, .mob-icon { display: none !important }');
      if (g.nl === false) addStyle('.nav-link span:last-child, .mob-label { display: none !important }');
      if (g.navIconW   !== undefined && g.navIconW   !== 15) addStyle('#desktopNav .nav-link>span[style*="inline-flex"]{width:'+g.navIconW+'px!important;height:'+g.navIconW+'px!important}#desktopNav .nav-link>span[style*="inline-flex"] svg{width:'+g.navIconW+'px!important;height:'+g.navIconW+'px!important}');
      if (g.navIconGap !== undefined && g.navIconGap !== 5)  addStyle('#desktopNav .nav-link{gap:'+g.navIconGap+'px!important}');
      if (g.navPadH    !== undefined && g.navPadH    !== 12) addStyle('#desktopNav .nav-link{padding-left:'+g.navPadH+'px!important;padding-right:'+g.navPadH+'px!important}');
      if (g.navPadV    !== undefined && g.navPadV    !== 5)  addStyle('#desktopNav .nav-link{padding-top:'+g.navPadV+'px!important;padding-bottom:'+g.navPadV+'px!important}');
      if (g.navFs      !== undefined && g.navFs      !== 10) addStyle('#desktopNav .nav-link{font-size:'+g.navFs+'px!important}');
      if (g.mobIconW !== undefined && g.mobIconW !== 20) addStyle('.mob-nav-link>span[style*="inline-flex"]{width:'+g.mobIconW+'px!important;height:'+g.mobIconW+'px!important}.mob-nav-link>span[style*="inline-flex"] svg{width:'+g.mobIconW+'px!important;height:'+g.mobIconW+'px!important}');
      if (g.mobGap   !== undefined && g.mobGap   !== 3)  addStyle('.mob-nav-link{gap:'+g.mobGap+'px!important}');
      if (g.mobPadH  !== undefined && g.mobPadH  !== 2)  addStyle('.mob-nav-link{padding-left:'+g.mobPadH+'px!important;padding-right:'+g.mobPadH+'px!important}');
      if (g.mobFs    !== undefined && g.mobFs    !== 7)   addStyle('.mob-label{font-size:'+g.mobFs+'px!important}');
      if (g.mobH     !== undefined && g.mobH     !== 62)  addStyle(':root{--mob-nav-h:'+g.mobH+'px!important}');
      if (g.hamIconW !== undefined && g.hamIconW !== 20) addStyle('.ham-item>span[style*="inline-flex"]{width:'+g.hamIconW+'px!important;height:'+g.hamIconW+'px!important}.ham-item>span[style*="inline-flex"] svg{width:'+g.hamIconW+'px!important;height:'+g.hamIconW+'px!important}');
      if (g.hamGap   !== undefined && g.hamGap   !== 14) addStyle('.ham-menu a{gap:'+g.hamGap+'px!important}');
      if (g.hamPadH  !== undefined && g.hamPadH  !== 16) addStyle('.ham-menu a{padding-left:'+g.hamPadH+'px!important;padding-right:'+g.hamPadH+'px!important}');
      if (g.hamPadV  !== undefined && g.hamPadV  !== 13) addStyle('.ham-menu a{padding-top:'+g.hamPadV+'px!important;padding-bottom:'+g.hamPadV+'px!important}');
      if (g.hamFs    !== undefined && g.hamFs    !== 12) addStyle('.ham-menu a{font-size:'+g.hamFs+'px!important}');
    });
  }

  /* ════════════════════════════════════════════════
     PAGE LOADER
     Each page has its own inline <script> that runs
     the particle/bar animation immediately on load.
     This function only handles the settings toggle:
       • loader:false  → hide instantly (no flash)
       • loader:true   → do nothing (inline handles it)
     The early-hide snippet in each page's inline
     script also reads localStorage directly so the
     loader is killed before a single frame renders.
  ════════════════════════════════════════════════ */
  function startLoader(s) {
    var showLoader = !s || !s.global || s.global.loader !== false;
    if (!showLoader) {
      var ldr = document.getElementById('pageLoader');
      if (ldr) {
        ldr.style.display = 'none';
        ldr.style.visibility = 'hidden';
        ldr.style.opacity = '0';
        ldr.style.pointerEvents = 'none';
      }
    }
    /* Inline script already drives the bar — no second interval needed */
  }

  /* ════════════════════════════════════════════════
     LOADER COLOUR SYNC
     Overrides all hardcoded loader colours so the
     loader ring, bar, title, particles and glow
     all follow the global neon palette from settings.

     Colour roles:
       c1  = --neon   (primary   — ring top, bar start, title anchor)
       c2  = --neon2  (secondary — ring left)
       c3  = --neon3  (tertiary  — ring bottom / accent)
       c4  = --green  (quaternary — ring right, mid-ring top)
       c5  = --amber  (quinary   — mid-ring bottom, particles)
       bg  = --bg     (loader background — dark panel)

     Particle colours in the inline script are also
     updated via window._MBP_LOADER_COLORS so the
     next page load picks up the right set.
     (Current-load particles are already in the DOM
     by the time this runs — they stay as-is unless
     the theme is changed and the page is reloaded.)
  ════════════════════════════════════════════════ */
  function applyLoaderColors(s) {
    if (!s || !s.global) return;
    var g = s.global;

    /* Only apply if at least one neon colour has been customised */
    var hasCustom = g.neon || g.neon2 || g.neon3 || g.green || g.amber || g.bg;
    if (!hasCustom) return;

    /* Resolve colours — fall back to default palette if not set */
    var c1  = g.neon   || '#00f0ff';   /* primary   */
    var c2  = g.neon2  || '#cc00ff';   /* secondary */
    var c3  = g.neon3  || '#ff0088';   /* tertiary  */
    var c4  = g.green  || '#00ff77';   /* green     */
    var c5  = g.amber  || '#ffee00';   /* amber     */
    var bgC = g.bg     || '#020814';   /* loader bg */

    /* Build rgb strings for rgba() usage */
    var r1  = hexToRgb(c1)  || '0,240,255';
    var r2  = hexToRgb(c2)  || '204,0,255';
    var r3  = hexToRgb(c3)  || '255,0,136';
    var r4  = hexToRgb(c4)  || '0,255,119';
    var r5  = hexToRgb(c5)  || '255,238,0';

    /* Slightly darker variant of c1 for the mid-ring second colour */
    var c1dark = shadeColor(c1, -40) || '#ff5500';

    var css = [
      /* Loader backdrop */
      '#pageLoader { background: ' + bgC + ' !important; }',
      '#pageLoader::before { background-image:',
      '  linear-gradient(rgba(' + r1 + ',0.04) 1px, transparent 1px),',
      '  linear-gradient(90deg, rgba(' + r1 + ',0.04) 1px, transparent 1px) !important; }',
      '#pageLoader::after { background: radial-gradient(ellipse 70% 50% at 50% 60%,',
      '  rgba(' + r1 + ',0.08) 0%, rgba(' + r2 + ',0.05) 40%, transparent 70%) !important; }',

      /* Outer ring — top=c3, right=c1, bottom=c4, left=c2 */
      '.ld-ring {',
      '  border-top-color:    ' + c3 + ' !important;',
      '  border-right-color:  ' + c1 + ' !important;',
      '  border-bottom-color: ' + c4 + ' !important;',
      '  border-left-color:   ' + c2 + ' !important;',
      '  box-shadow: 0 0 20px rgba(' + r1 + ',0.6), 0 0 50px rgba(' + r2 + ',0.2), inset 0 0 20px rgba(' + r1 + ',0.06) !important; }',

      /* Mid ring — top=c5, bottom=c1dark */
      '.ld-ring-mid {',
      '  border-top-color:    ' + c5     + ' !important;',
      '  border-bottom-color: ' + c1dark + ' !important; }',

      /* Inner ring — left=c4, right=c2 */
      '.ld-ring-inner {',
      '  border-left-color:  ' + c4 + ' !important;',
      '  border-right-color: ' + c2 + ' !important; }',

      /* Icon glow */
      '.ld-icon { filter: drop-shadow(0 0 12px rgba(' + r1 + ',0.8)) !important; }',
      '@keyframes ldIconPulse {',
      '  from { transform:scale(0.9); filter:drop-shadow(0 0 8px rgba(' + r1 + ',0.5)); }',
      '  to   { transform:scale(1.1); filter:drop-shadow(0 0 20px rgba(' + r1 + ',1.0)); } }',

      /* Title rainbow gradient */
      '.ld-title {',
      '  background: linear-gradient(90deg,' + c3 + ',' + c1 + ',' + c4 + ',' + c2 + ',' + c3 + ') !important;',
      '  background-size: 300% 100% !important;',
      '  -webkit-background-clip: text !important; -webkit-text-fill-color: transparent !important;',
      '  background-clip: text !important;',
      '  filter: drop-shadow(0 0 12px rgba(' + r1 + ',0.6)) !important; }',

      /* Sub text */
      '.ld-sub { color: rgba(' + r1 + ',0.5) !important; }',

      /* Bar track + bar */
      '.ld-bar-wrap {',
      '  background: rgba(' + r1 + ',0.08) !important;',
      '  box-shadow: 0 0 8px rgba(' + r1 + ',0.15) !important; }',
      '.ld-bar {',
      '  background: linear-gradient(90deg,' + c3 + ',' + c1 + ',' + c4 + ',' + c2 + ') !important;',
      '  background-size: 300% 100% !important;',
      '  box-shadow: 0 0 14px rgba(' + r1 + ',0.8), 0 0 4px #fff !important; }',

      /* % label */
      '.ld-pct { color: rgba(' + r1 + ',0.6) !important; }',
    ].join('\n');

    addStyle(css);

    /* Expose the updated particle colour palette so the inline script can
       pick it up on the NEXT load (current-load particles are already DOM nodes). */
    window._MBP_LOADER_COLORS = [c1, c2, c3, c4, c5];
  }

  /* ════════════════════════════════════════════════
     NAV ITEMS — labels, icons, order, visibility
  ════════════════════════════════════════════════ */
  function applyNavItems(s) {
    if (!s || !s.global) return;
    var g = s.global;
    onReady(function() {
      if (g.ham    === false) { var hb = document.querySelector('.ham-btn'); if (hb) hb.style.display = 'none'; }
      if (g.moblbl === false) addStyle('.mob-label { display:none !important }');

      var items = g.navItems;
      if (!items || !Array.isArray(items)) return;

      var controlled = {};
      items.forEach(function(item) { controlled[item.href] = true; });

      function reorder(container, selector, applyFn) {
        if (!container) return;
        var links = container.querySelectorAll(selector);
        var map = {}, pinned = [];
        links.forEach(function(a) {
          var href = a.getAttribute('href');
          if (controlled[href]) map[href] = a; else pinned.push(a);
        });
        var ordered = [];
        items.forEach(function(item) {
          var el = map[item.href]; if (!el) return;
          if (item.visible === false) { el.style.display = 'none'; return; }
          el.style.display = ''; applyFn(el, item); ordered.push(el);
        });
        ordered.forEach(function(el) { container.appendChild(el); });
        pinned.forEach(function(el)  { container.appendChild(el); });
      }

      reorder(document.getElementById('desktopNav'), '.nav-link', function(el, item) {
        var sp = el.querySelector('span:last-child');
        if (sp && !sp.querySelector('svg')) sp.textContent = item.label;
      });
      reorder(document.querySelector('#mobNav .mob-nav-inner') || document.querySelector('.mob-nav-inner'), '.mob-nav-link', function(el, item) {
        var lbl = el.querySelector('.mob-label'); if (lbl) lbl.textContent = item.label;
        if (!el.querySelector('span[style*="inline-flex"]'))
          el.childNodes.forEach(function(n) { if (n.nodeType === 3 && n.textContent.trim()) n.textContent = item.icon; });
      });
      reorder(document.getElementById('hamMenu'), '.ham-item', function(el, item) {
        var sp = el.querySelector('span:last-child');
        if (sp && !sp.querySelector('svg')) sp.textContent = item.label;
        if (!el.querySelector('span[style*="inline-flex"]'))
          el.childNodes.forEach(function(n) { if (n.nodeType === 3 && n.textContent.trim()) n.textContent = item.icon + ' '; });
      });
    });
  }

  function getPageSettings(s, pageId) { return (!s || !pageId) ? {} : (s[pageId] || {}); }

  function getSetting(pageId, key, defaultVal) {
    var s = getSettings(); if (!s) return defaultVal;
    if (!pageId && s.global && key in s.global) return s.global[key];
    if (pageId  && s[pageId] && key in s[pageId]) return s[pageId][key];
    return defaultVal;
  }

  /* ════════════════════════════════════════════════
     DASHBOARD — Full Control
  ════════════════════════════════════════════════ */
  function applyDashboardFeatures(s) {
    if (!s || !s.dashboard) return;
    var ps = s.dashboard;

    /* CSS-immediate hides */
    if (ps.showPCBtn    === false) addStyle('#dashPassCheckerWrap { display:none !important }');
    if (ps.showDownload === false) addStyle('#dashDownloadWrap    { display:none !important }');
    if (ps.showBusGrid  === false) addStyle('#dashBusGridWrap     { display:none !important }');
    if (ps.showBoarding === false) addStyle('#dashBoardingCard    { display:none !important }');
    if (ps.showPassFee  === false) addStyle('#dashPassFeeCard     { display:none !important }');
    if (ps.showBoys     === false) addStyle('#statBoys            { display:none !important }');
    if (ps.showGirls    === false) addStyle('#statGirls           { display:none !important }');
    if (ps.showDateLabel   === false) addStyle('#dateLabel        { display:none !important }');
    if (ps.showLastRefresh === false) addStyle('#lastRefresh, #dbDriveDot { display:none !important }');
    if (ps.showStats === false) addStyle('#statGrid > *:not(#dashBoardingCard):not(#dashPassFeeCard) { display:none !important }');
    if (ps.showBusSearch === false) addStyle('#busSearch          { display:none !important }');
    if (ps.busMinW && ps.busMinW !== 120) addStyle('#busGrid { grid-template-columns: repeat(auto-fill,minmax(' + ps.busMinW + 'px,1fr)) !important }');
    if (typeof ps.statCols !== 'undefined' && ps.statCols !== 4) addStyle('#statGrid { grid-template-columns: repeat(' + ps.statCols + ',1fr) !important }');

    /* Popup modals — still use onReady since these may not exist yet */
    onReady(function() {
      if (ps.showBoardingPopup === false) hideId('boardingPopupModal');
      if (ps.showPassFeePopup  === false) hideId('passFeeModal');
      if (ps.showStudentDetail === false) hideId('studentDetailModal');
      if (typeof ps.refresh !== 'undefined') window._MBP_DASH_REFRESH = parseInt(ps.refresh, 10) || 0;
    });
  }

  /* ════════════════════════════════════════════════
     STUDENTS — Full Control
  ════════════════════════════════════════════════ */
  function applyStudentsFeatures(s) {
    if (!s || !s.students) return;
    var ps = s.students;

    /* ── CSS-immediate hides (apply before paint, can't be overridden) ── */

    /* Action buttons — use addStyle so even dynamically-touched buttons stay hidden */
    if (ps.showAddBtn   === false) addStyle('#addStudentBtn  { display:none !important }');
    if (ps.showImportBtn=== false) addStyle('#tabImport      { display:none !important }');
    if (ps.showSignBtn  === false) addStyle('#signCollectBtn { display:none !important }');
    if (ps.showFormBtn  === false) addStyle('#stuFormBtn     { display:none !important }');
    if (ps.showFieldBtn === false) addStyle('#fieldConfigBtn { display:none !important }');

    /* Stat cards */
    if (ps.showStatAll  === false) addStyle('#statAll                     { display:none !important }');
    if (ps.showGender   === false) addStyle('#statBoys, #statGirls        { display:none !important }');
    if (ps.showPassList === false) addStyle('#statPassList, #passListOverlay { display:none !important }');

    /* Search & filters */
    if (ps.showSearch === false) addStyle('#searchInput { display:none !important }');
    if (ps.showBus    === false) {
      addStyle('#busFilter, #stuBusColHeader { display:none !important }');
      addStyle('.stu-card-bus { display:none !important }');
    }
    if (ps.showDept === false) {
      addStyle('#stuDeptColHeader { display:none !important }');
      addStyle('.stu-badge-dept { display:none !important }');
    }
    if (ps.showSearch === false && ps.showBus === false)
      addStyle('#stuSearchFilterCard { display:none !important }');

    /* View controls */
    if (ps.showViewToggle === false) addStyle('#stuViewToggleBar { display:none !important }');
    if (ps.showExport     === false) addStyle('#exportCsvBtn     { display:none !important }');
    if (ps.showExportSync === false) addStyle('#exportSyncBtn    { display:none !important }');

    /* Gender filter bar */
    if (ps.showGenderFilter === false) addStyle('#genderFilterBar { display:none !important }');

    /* Table columns */
    if (ps.showPhoto === false) {
      window._MBP_STU_HIDE_PHOTO = true;
      addStyle('#stuPhotoColHeader { display:none !important }');
      addStyle('#viewTableWrap td:first-child { display:none !important }');
      addStyle('.stu-card-avatar { display:none !important }');
    }
    if (ps.showPassBadge === false) {
      window._MBP_STU_HIDE_PASS_BADGE = true;
      addStyle('.stu-badge-active, .stu-badge-inactive, .stu-badge-unpaid, .stu-badge-partial { display:none !important }');
      addStyle('#viewTableWrap .badge.badge-green, #viewTableWrap .badge.badge-red, #viewTableWrap .badge.badge-amber, .pass-bar { display:none !important }');
    }
    if (ps.showExpiry === false) {
      window._MBP_STU_HIDE_EXPIRY = true;
      addStyle('.stu-badge-year { display:none !important }');
    }

    /* Bus entry tab */
    if (ps.showBusEntry === false) addStyle('#busEntryTab { display:none !important }');

    /* Students list card */
    if (ps.showListCard === false) addStyle('#stuListCard { display:none !important }');

    /* Sync modal */
    if (ps.showSyncModal === false) addStyle('#syncModal { display:none !important }');

    /* Card density */
    if (typeof ps.cardDensity !== 'undefined' && ps.cardDensity !== 2) {
      var gap = ps.cardDensity === 1 ? '8px' : '20px';
      var pad = ps.cardDensity === 1 ? '10px' : '20px';
      addStyle('.student-card-grid{gap:' + gap + '!important}.stu-card{padding:' + pad + '!important}');
    }

    if (typeof ps.pageSize !== 'undefined') window._MBP_STU_PAGE_SIZE = parseInt(ps.pageSize, 10) || 50;
    if (ps.defaultCard === true) window._MBP_STU_DEFAULT_VIEW = 'card';

    /* Pass list: also block sessionStorage auto-open */
    if (ps.showPassList === false) {
      onReady(function() {
        try { sessionStorage.removeItem('openPassList'); } catch(e) {}
      });
    }
  }

  /* ════════════════════════════════════════════════
     STUDENT FORM — Full Control
  ════════════════════════════════════════════════ */
  function applyStuFormFeatures(s) {
    if (!s || !s.stuform) return;
    var ps = s.stuform;

    /* Section cards */
    if (ps.showPersonal  === false) addStyle('#s1 { display:none !important }');
    if (ps.showAcademic  === false) addStyle('#s2 { display:none !important }');
    if (ps.showBusPass   === false) addStyle('#s3 { display:none !important }');
    if (ps.showSignature === false) addStyle('#s4 { display:none !important }');

    /* Photo upload */
    if (ps.showPhoto === false) addStyle('#pThumb, #pFile { display:none !important }');

    /* Preview modal */
    if (ps.showPreview === false) addStyle('#previewModal { display:none !important }');

    /* Cancel button */
    if (ps.showCancel === false) addStyle('.btn-cx { display:none !important }');

    /* Signature panes — addStyle so they stay hidden even after tab-switch re-renders */
    if (ps.showSigDraw   === false) addStyle('#cWrap, #spDraw, #stDraw { display:none !important }');
    if (ps.showSigUpload === false) addStyle('#spUp, #stUp             { display:none !important }');
  }

  /* ════════════════════════════════════════════════
     BUSES — Full Control
  ════════════════════════════════════════════════ */
  function applyBusesFeatures(s) {
    if (!s || !s.buses) return;
    var ps = s.buses;

    /* Buttons */
    if (ps.showTempBus === false) addStyle('#tempBusBtn { display:none !important }');
    if (ps.showNewBus  === false) addStyle('#newBusBtn  { display:none !important }');

    /* Option 3: Entire bus grid section hide */
    if (ps.showBusSection === false) addStyle('#busGridSection { display:none !important }');

    /* Option 2: All bus cards hide (runtime flag) */
    if (ps.showBusCards === false) window._MBP_BUS_HIDE_ALL_CARDS = true;

    /* Option 1: Per-bus hide (comma-separated bus numbers e.g. "B185,B190") */
    if (ps.hiddenBuses && ps.hiddenBuses.trim()) {
      window._MBP_BUS_HIDDEN_LIST = ps.hiddenBuses.split(',').map(function(b) { return b.trim().toUpperCase(); }).filter(Boolean);
    }

    /* Search / filter / sort */
    if (ps.showSearch === false) addStyle('#busSearch, #busSearchClear { display:none !important }');
    if (ps.showFilter === false) addStyle('#busFilterStatus { display:none !important }');
    if (ps.showSort   === true)  addStyle('#busSortBy { display:block !important }');

    /* Card elements */
    if (ps.showFill   === false) addStyle('.bus-card-bar    { display:none !important }');
    if (ps.showPct    === false) addStyle('.bus-card-footer { display:none !important }');
    if (ps.showGSplit === false) addStyle('.bus-stat-mini:nth-child(3), .bus-stat-mini:nth-child(4) { display:none !important }');

    /* CSS fallback for dynamically-rendered card info (runtime flags are primary) */
    if (ps.showRoute    === false) addStyle('.bus-route-info    { display:none !important }');
    if (ps.showIcharge  === false) addStyle('.bus-incharge-info { display:none !important }');
    if (ps.showCapacity === false) addStyle('.bus-capacity-info { display:none !important }');
    if (ps.busCardW && ps.busCardW !== 170)
      addStyle('#busGridMain { grid-template-columns: repeat(auto-fill,minmax(' + ps.busCardW + 'px,1fr)) !important }');

    /* Top stats strip */
    if (ps.showStats === false) addStyle('#topStats { display:none !important }');

    /* Boarding attendance panel */
    if (ps.showBoardingBtn === false) {
      window._MBP_BUS_HIDE_BOARDING = true;
      addStyle('#boardingAttendancePanel { display:none !important }');
    }

    /* Date label in buses header */
    if (ps.showDateLabel === false) addStyle('#dateLabel { display:none !important }');

    /* Incharge modal trigger */
    if (ps.showInchargePanel === false) addStyle('#saveInchargeWrap { display:none !important }');

    /* Driver info modal button */
    if (ps.showDriverInfo === false) addStyle('#driverInfoModal { display:none !important }');

    /* Bus entry inner */
    if (ps.showBusEntry === false) addStyle('#busEntryPanel, #busEntryInner { display:none !important }');

    /* Gender tab row */
    if (ps.showGenderTabs === false) addStyle('#genderTabRow { display:none !important }');

    /* Runtime flags */
    if (typeof ps.refresh !== 'undefined' && ps.refresh !== 15) window._MBP_BUS_REFRESH = parseInt(ps.refresh, 10) || 0;
    if (ps.showRoute    === false) window._MBP_BUS_HIDE_ROUTE    = true;
    if (ps.showIcharge  === false) window._MBP_BUS_HIDE_INCHARGE = true;
    if (ps.showCapacity === false) window._MBP_BUS_HIDE_CAPACITY = true;
    if (ps.showPct      === false) window._MBP_BUS_HIDE_PCT      = true;

    if (ps.showStatBuses    === false) window._MBP_BUS_HIDE_STAT_BUSES    = true;
    if (ps.showStatStudents === false) window._MBP_BUS_HIDE_STAT_STUDENTS = true;
    if (ps.showStatBoarded  === false) window._MBP_BUS_HIDE_STAT_BOARDED  = true;
    if (ps.showStatTotal    === false) window._MBP_BUS_HIDE_STAT_TOTAL    = true;
    if (ps.showStatIncharge === false) window._MBP_BUS_HIDE_STAT_INCHARGE = true;
    if (ps.showStatDrivers  === false) window._MBP_BUS_HIDE_STAT_DRIVERS  = true;
  }





  /* ════════════════════════════════════════════════
     FEES — Full Control
  ════════════════════════════════════════════════ */
  function applyFeesFeatures(s) {
    if (!s || !s.fees) return;
    var ps = s.fees;

    /* Tabs */
    if (ps.showFeesTab   === false) addStyle('#tabBtnFees   { display:none !important }');
    if (ps.showStatusTab === false) addStyle('#tabBtnStatus  { display:none !important }');
    if (ps.showUnpaidBadge === false) addStyle('#unpaidBadge { display:none !important }');

    /* Fee tab */
    if (ps.showBusCardsList=== false) addStyle('#busCardsSection { display:none !important }');
    if (ps.showSummaryCards=== false) addStyle('#summaryGrid { display:none !important }');
    if (ps.showBusSearch   === false) addStyle('#busSearchInput, #busClearBtn, #busDropdownList { display:none !important }');
    if (ps.showEditDelBtns === false) addStyle('.act-btn.act-edit, .act-btn.act-del { display:none !important }');
    if (ps.showStatusToggle=== false) addStyle('.status-toggle-wrap { display:none !important }');
    if (ps.showRouteArea   === false) addStyle('#busRouteArea { display:none !important }');
    if (ps.showFeeModal    === false) addStyle('#feeModal { display:none !important }');

    /* Status tab */
    if (ps.showTmSetupBtn  === false) addStyle('[onclick="openTmSetup()"] { display:none !important }');
    /* showStatusStats: hides the combined stat grid inside #subStatus (Status tab only)
       Actual stat IDs in Status tab: ss_total, ss_paid, ss_unpaid, ss_collected, st_active, st_inactive, st_unpaid, st_signed */
    if (ps.showStatusStats === false) addStyle('#subStatus .fee-summary-grid, #ss_total, #ss_paid, #ss_unpaid, #ss_collected, #st_active, #st_inactive, #st_unpaid, #st_signed { display:none !important }');
    if (ps.showSearch      === false) addStyle('#statusSearch { display:none !important }');
    if (ps.showFeeFilters  === false) addStyle('[data-sf] { display:none !important }');
    if (ps.showBillFilters === false) addStyle('[data-bfilter] { display:none !important }');
    if (ps.showSigned      === false) addStyle('[data-bfilter="signed"], [data-bfilter="unsigned"] { display:none !important }');
    if (ps.showExportCsv   === false) addStyle('#tabStatus .btn-export-csv { display:none !important }');
    if (ps.showSignBtn     === false) addStyle('.btn-sign { display:none !important }');
    if (ps.showViewBillBtn === false) addStyle('.btn-view-bill { display:none !important }');
    if (ps.showAutoGenBtn  === false) addStyle('.btn-auto-gen, #agRunBtn { display:none !important }');
    if (ps.showQuickPay    === false) addStyle('#quickPayBanner { display:none !important }');

    /* Bill modal */
    if (ps.showPrint      === false) addStyle('.btn-print-bill { display:none !important }');
    /* showWA: WhatsApp send — fee-bill.html has no WA buttons currently; rule kept harmless */
    if (ps.showWA         === false) addStyle('.btn-wa, #waBillBtn { display:none !important }');
    if (ps.showBarcodeBtn === false) addStyle('#downloadBarcodeBtn { display:none !important }');

    /* Pay modal */
    if (ps.showPayModal === false) addStyle('#payModal { display:none !important }');

    /* Quick fee modal */
    if (ps.showQuickFeeModal === false) addStyle('#quickFeeModal { display:none !important }');

    /* Auto-gen modal */
    if (ps.showAutoGenModal === false) addStyle('#autoGenModal { display:none !important }');

    /* Date label */
    if (ps.showDateLabel === false) addStyle('#feesDateLabel { display:none !important }');

    /* Runtime flags */
    if (ps.autoCalc   === false) window._MBP_FEE_NO_AUTOCALC  = true;
    if (ps.confirmFee === false) window._MBP_FEE_NO_CONFIRM   = true;
    /* showHistory: fee-bill.html has no payment history section currently — flag kept for future */
    if (ps.showHistory=== false) window._MBP_FEE_HIDE_HISTORY = true;
    if (ps.showEditDelBtns  === false) window._MBP_FEE_HIDE_EDIT_DEL      = true;
    if (ps.showStatusToggle === false) window._MBP_FEE_HIDE_STATUS_TOGGLE  = true;
    if (ps.showSignBtn      === false) window._MBP_FEE_HIDE_SIGN_BTN       = true;
    if (ps.showViewBillBtn  === false) window._MBP_FEE_HIDE_VIEW_BILL      = true;
    if (ps.year && ps.year !== 2024)   window._MBP_FEE_DEFAULT_YEAR = parseInt(ps.year, 10);

    if (ps.cardDensity && ps.cardDensity !== 2) {
      var gap = ps.cardDensity === 1 ? '8px' : '20px';
      var pad = ps.cardDensity === 1 ? '10px' : '20px';
      addStyle('.cards-grid{gap:' + gap + '!important}.bill-card{padding:' + pad + '!important}');
    }

    onReady(function() {
      var yr = window._MBP_FEE_DEFAULT_YEAR;
      if (yr) { document.querySelectorAll('input[id*="year"], select[id*="year"]').forEach(function(el) { if (!el.value || el.value === '2024') el.value = yr; }); window._MBP_FEE_YEAR_SEEDED = yr; }
    });
  }

  /* ════════════════════════════════════════════════
     ADMIN — Full Control
  ════════════════════════════════════════════════ */
  function applyAdminFeatures(s) {
    if (!s || !s.admin) return;
    var ps = s.admin;

    /* Tabs */
    if (ps.showFields   === false) addStyle('[data-tab="fields"],   #t_fields,   #tab_fields   { display:none !important }');
    if (ps.showSheet    === false) addStyle('[data-tab="sheet"],    #t_sheet,    #tab_sheet    { display:none !important }');
    if (ps.showDrive    === false) addStyle('[data-tab="drive"],    #t_drive,    #tab_drive    { display:none !important }');

    /* Auto-activate first visible tab */
    if (ps.showFields === false || ps.showSheet === false || ps.showDrive === false) {
      onReady(function() {
        var order  = ['fields', 'sheet', 'drive'];
        var hidden = { fields: ps.showFields === false, sheet: ps.showSheet === false, drive: ps.showDrive === false };
        if (hidden.fields) { var first = order.filter(function(t) { return !hidden[t]; })[0]; if (first && typeof window.showTab === 'function') window.showTab(first); }
      });
    }

    /* Header */
    if (ps.showLockBtn  === false) addStyle('#adminLockBtn { display:none !important }');
    if (ps.showPageSub  === false) addStyle('#adminPageSub { display:none !important }');

    /* Drive connection banner */
    if (ps.showDriveBanner === false) addStyle('#driveConnBanner { display:none !important }');

    /* Sync status rows */
    if (ps.showSheetStatus === false) addStyle('#indSheetRow { display:none !important }');
    if (ps.showDriveStatus === false) addStyle('#indDriveRow { display:none !important }');

    /* Field Config cards */
    if (ps.showBusList       === false) addStyle('#adminCard_busList, #adminCard_busCol { display:none !important }');
    if (ps.showColleges      === false) addStyle('#adminCard_colleges { display:none !important }');
    if (ps.showBusList === false && ps.showColleges === false) addStyle('#adminCard_busCol { display:none !important }');
    if (ps.showDepts         === false) addStyle('#adminCard_depts { display:none !important }');
    if (ps.showYearOptions   === false) addStyle('#adminCard_yearOptions { display:none !important }');
    if (ps.showDepts === false && ps.showYearOptions === false) addStyle('#adminCard_deptCol { display:none !important }');
    if (ps.showGenderOptions === false) addStyle('#adminCard_genderWrap, #adminCard_gender { display:none !important }');
    if (ps.showBoardingPts   === false) addStyle('#adminCard_boardingPoints { display:none !important }');
    if (ps.showPassTypes     === false) addStyle('#adminCard_passTypes { display:none !important }');
    if (ps.showBoardingPts === false && ps.showPassTypes === false) addStyle('#adminCard_bpPassCol { display:none !important }');
    if (ps.showBusStops      === false) addStyle('#adminCard_busStopsWrap, #adminCard_busStops { display:none !important }');

    /* Sheet tab */
    if (ps.showSyncIncharges === false) addStyle('#sheetSyncInchargesBtn { display:none !important }');
    if (ps.showSyncInterval  === false) addStyle('#syncIntervalSelect, #syncIntervalMsg { display:none !important }');
    if (ps.showSyncCustom    === false) addStyle('#syncCustomWrap, #syncCustomInput { display:none !important }');

    /* Behaviour */
    if (ps.confirmDel === false) window._MBP_ADMIN_NO_CONFIRM_DEL = true;
    if (typeof ps.timeout !== 'undefined' && ps.timeout !== 30) window._MBP_ADMIN_TIMEOUT = parseInt(ps.timeout, 10) || 30;
  }

  /* ════════════════════════════════════════════════
     INCHARGE — Full Control
     Verified against actual incharge.html IDs
  ════════════════════════════════════════════════ */
  function applyInchargeFeatures(s) {
    if (!s || !s.incharge) return;
    var ps = s.incharge;

    /* QR scanner overlay */
    if (ps.showQR === false) addStyle('#icQrScannerOverlay { display:none !important }');

    /* Stats grid — all cards */
    if (ps.showStats === false) addStyle('.ic-stats-grid, .ic-stats-grid-bottom { display:none !important }');

    /* Individual stat cards */
    if (ps.showStatAll      === false) addStyle('#scAll        { display:none !important }');
    if (ps.showStatBoarded  === false) addStyle('#scBoarded    { display:none !important }');
    if (ps.showStatPending  === false) addStyle('#scPending    { display:none !important }');
    if (ps.showStatWithPass === false) addStyle('#scWithPass   { display:none !important }');
    if (ps.showStatNoPass   === false) addStyle('#scNoPass     { display:none !important }');
    if (ps.showStatAbsent   === false) addStyle('#scAbsent     { display:none !important }');
    if (ps.showStatActive   === false) addStyle('#scActivePass   { display:none !important }');
    if (ps.showStatInactive === false) addStyle('#scInactivePass { display:none !important }');

    /* Search */
    if (ps.showSearch === false) addStyle('#icSearch { display:none !important }');

    /* Status filter (show if enabled) */
    if (ps.showFilter === true) addStyle('#icStatusFilter { display:block !important }');

    /* Date label */
    if (ps.showDateLabel === false) addStyle('#icDateLabel { display:none !important }');

    /* Gender banner */
    if (ps.showGender === false) addStyle('#genderBanner { display:none !important }');

    /* Bus chip */
    if (ps.showBusChip === false) addStyle('#icBusChip { display:none !important }');

    /* Brand hero */
    if (ps.showHero === false) addStyle('#icBrandHero { display:none !important }');

    /* Bottom logout bar */
    if (ps.showLogout === false) addStyle('#icBottomLogout { display:none !important }');

    /* Drive photo upload buttons */
    if (ps.showPhotoUpload === false) addStyle('#driveFolderWithPass, #driveFolderWithoutPass { display:none !important }');

    /* Decode bar */
    if (ps.showDecodeBar === false) addStyle('#icDecodeBar { display:none !important }');

    /* Temp badge */
    if (ps.showTempBadge === false) addStyle('#icTempBadge { display:none !important }');

    /* Fee status badge */
    if (ps.showFeeStatus === false) addStyle('#icFeeStatusBadge { display:none !important }');

    /* Pass card preview in boarding list */
    if (ps.showPassCard === false) addStyle('#icBp_front, #icBp_back { display:none !important }');

    /* Compact mode flag */
    if (ps.compact === true) window._MBP_INCHARGE_COMPACT = true;

    if (typeof ps.autoLock !== 'undefined' && ps.autoLock !== 10) window._MBP_INCHARGE_AUTO_LOCK = parseInt(ps.autoLock, 10) || 10;
  }

  /* ════════════════════════════════════════════════
     PASS CHECKER — Full Control
     Verified against actual pass-checker.html IDs
  ════════════════════════════════════════════════ */
  function applyPassCheckerFeatures(s) {
    if (!s || !s.passchecker) return;
    var ps = s.passchecker;

    /* Scanner pane (QR tab) */
    if (ps.showQR === false) addStyle('#pane-scanner, #tab1, #tab1b { display:none !important }');

    /* Camera & start button */
    if (ps.showCamera === false) addStyle('#camWrap, #btnStart { display:none !important }');

    /* Manual checker pane */
    if (ps.showID === false) addStyle('#pane-checker, #tab2, #tab2b, #formSection, #checkerCard { display:none !important }');

    /* Result modal */
    if (ps.showResult === false) addStyle('#resultSection { display:none !important }');

    /* History section */
    if (ps.showHist === false) addStyle('#historySection { display:none !important }');

    /* Student photo in result */
    if (ps.showPhoto === false) addStyle('#resPhotoWrap, #resPhoto, #resPhotoPlaceholder { display:none !important }');

    /* Fee banner in result */
    if (ps.showFeeBanner === false) addStyle('#feeBanner, #feeStatusBadge { display:none !important }');

    /* Extra info section */
    if (ps.showExtra === false) addStyle('#extraSection, #extraGrid { display:none !important }');

    /* Quick pay panel */
    if (ps.showQuickPay === false) addStyle('#bcQuickPayPanel { display:none !important }');

    /* Sync pill */
    if (ps.showSyncPill === false) addStyle('#syncPill { display:none !important }');

    /* Barcode result section */
    if (ps.showBarcodeResult === false) addStyle('#barcodeResultSection, #barcodeResultCard { display:none !important }');

    /* Pass print card */
    if (ps.showPrintCard === false) addStyle('#printCard, #pc2_front, #pc2_back { display:none !important }');

    /* Scanner title/hint */
    if (ps.showScannerHint === false) addStyle('#scannerHint, #scannerTitle { display:none !important }');

    /* Decode bar */
    if (ps.showDecodeBar === false) addStyle('#decodeBar { display:none !important }');

    /* Share modal */
    if (ps.showShare === false) addStyle('#shareModal { display:none !important }');

    /* Source badge */
    if (ps.showSourceBadge === false) addStyle('#sourceBadge, #scanTypeBadge { display:none !important }');

    /* Live sync badge */
    if (ps.showLiveSyncBadge === false) addStyle('#bcLiveSyncBadge { display:none !important }');

    if (ps.sound === true) window._MBP_PC_SOUND = true;
    if (typeof ps.histLimit !== 'undefined' && ps.histLimit !== 20) window._MBP_PC_HIST_LIMIT = parseInt(ps.histLimit, 10) || 20;
  }

  /* ════════════════════════════════════════════════
     SIGNATURE — Full Control
  ════════════════════════════════════════════════ */
  function applySignatureFeatures(s) {
    if (!s || !s.signature) return;
    var ps = s.signature;

    if (ps.showBulk    === false) addStyle('#bulkSignBtn,   .btn-bulk-sign        { display:none !important }');
    if (ps.showDateF   === false) addStyle('#sigDateFilter, .sig-date-filter-wrap { display:none !important }');
    if (ps.showBusF    === false) addStyle('#sigBusFilter,  .sig-bus-filter-wrap  { display:none !important }');
    if (ps.showExport  === false) addStyle('#sigExportBtn,  .btn-sig-export       { display:none !important }');
    if (ps.showPending === false) addStyle('#pendingBadge,  .unsigned-count-badge { display:none !important }');
    if (ps.confirmSign === false) window._MBP_SIG_NO_CONFIRM = true;
  }

  /* ════════════════════════════════════════════════
     SETTINGS — Full Control
     Applies to settings.html itself
  ════════════════════════════════════════════════ */
  function applySettingsFeatures(s) {
    if (!s || !s.settings) return;
    var ps = s.settings;

    /* ── Page tabs bar visibility ── */
    var tabMap = {
      showTabDashboard:   '[data-pg="dashboard"]',
      showTabStudents:    '[data-pg="students"]',
      showTabBuses:       '[data-pg="buses"]',
      showTabFees:        '[data-pg="fees"]',
      showTabIncharge:    '[data-pg="incharge"]',
      showTabPasschecker: '[data-pg="passchecker"]',
      showTabSignature:   '[data-pg="signature"]',
      showTabAdmin:       '[data-pg="admin"]',
      showTabStuform:     '[data-pg="stuform"]',
    };
    onReady(function() {
      Object.keys(tabMap).forEach(function(key) {
        if (ps[key] === false) {
          var el = document.querySelector('#ptBar ' + tabMap[key]);
          if (el) el.style.display = 'none';
        }
      });

      /* Header action buttons */
      if (ps.showSaveAll   === false) {
        document.querySelectorAll('.btn-solid').forEach(function(b) {
          if (b.getAttribute('onclick') === 'saveAll()') b.style.display = 'none';
        });
      }
      if (ps.showResetAll  === false) {
        document.querySelectorAll('.btn-ghost').forEach(function(b) {
          if (b.getAttribute('onclick') === 'resetAll()') b.style.display = 'none';
        });
      }
      if (ps.showSaveStatus === false) {
        var ss = document.getElementById('saveStatus');
        if (ss) ss.style.display = 'none';
      }

      /* Bottom action bar */
      if (ps.showActionBar === false) {
        var ab = document.querySelector('.action-bar');
        if (ab) ab.style.display = 'none';
      }
      if (ps.showPreviewBtn === false) {
        document.querySelectorAll('.btn-amber').forEach(function(b) {
          if (b.getAttribute('onclick') === 'previewPg()') b.style.display = 'none';
        });
      }
      if (ps.showOpenBtn === false) {
        var ob = document.getElementById('openBtn');
        if (ob) ob.style.display = 'none';
      }

      /* Global sidebar nav items */
      var snavMap = {
        showGlobalColors:  '[data-sn="colors"]',
        showGlobalBrand:   '[data-sn="brand"]',
        showGlobalLayout:  '[data-sn="layout"]',
        showGlobalEffects: '[data-sn="effects"]',
        showGlobalNav:     '[data-sn="nav"]',
        showGlobalPages:   '[data-sn="pages"]',
      };
      Object.keys(snavMap).forEach(function(key) {
        if (ps[key] === false) {
          var el = document.querySelector('#snav-global ' + snavMap[key]);
          if (el) el.style.display = 'none';
        }
      });

      /* Import / export buttons in Pages overview */
      if (ps.showExportBtn === false) {
        document.querySelectorAll('.btn-neon').forEach(function(b) {
          if (b.getAttribute('onclick') === 'exportS()') b.style.display = 'none';
        });
      }
      if (ps.showImportBtn === false) {
        document.querySelectorAll('.btn-neon').forEach(function(b) {
          if ((b.getAttribute('onclick') || '').indexOf('impFile') !== -1) b.style.display = 'none';
        });
      }
    });
  }

  /* ════════════════════════════════════════════════
     RUN
  ════════════════════════════════════════════════ */
  var s      = getSettings();
  var pageId = getCurrentPage();

  applyGlobalCSS(s);
  applyLoaderColors(s);   /* must run after applyGlobalCSS sets CSS vars */
  applyPageColors(s, pageId);
  applyPageHeader(s, pageId);
  applyBranding(s);
  applyNavSettings(s);
  applyNavItems(s);

  if (pageId === 'dashboard')   applyDashboardFeatures(s);
  if (pageId === 'students')    applyStudentsFeatures(s);
  if (pageId === 'stuform')     applyStuFormFeatures(s);
  if (pageId === 'buses')       applyBusesFeatures(s);
  if (pageId === 'fees')        applyFeesFeatures(s);
  if (pageId === 'admin')       applyAdminFeatures(s);
  if (pageId === 'incharge')    applyInchargeFeatures(s);
  if (pageId === 'passchecker') applyPassCheckerFeatures(s);
  if (pageId === 'signature')   applySignatureFeatures(s);
  if (pageId === 'settings')    applySettingsFeatures(s);

  document.addEventListener('DOMContentLoaded', function() { startLoader(s); });

  window.MBP_SETTINGS = {
    get:        getSettings,
    apply:      applyGlobalCSS,
    page:       function(id) { return getPageSettings(getSettings(), id || pageId); },
    getSetting: getSetting,
    pageId:     pageId,
    key:        STORAGE_KEY,
  };

})();
