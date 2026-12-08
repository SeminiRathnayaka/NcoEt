(function () {
    "use strict";

    function qs(sel, ctx) { return (ctx || document).querySelector(sel); }
    function qsa(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }

    function setupSidebar() {
        var shell = qs("#appShell");
        var toggle = qs("#mobileNavToggle");
        var overlay = qs("#sidebarOverlay");
        if (!shell || !toggle || !overlay) return;
        function open() { shell.classList.add("sidebar-open"); toggle.setAttribute("aria-expanded", "true"); }
        function close() { shell.classList.remove("sidebar-open"); toggle.setAttribute("aria-expanded", "false"); }
        toggle.addEventListener("click", function () { shell.classList.contains("sidebar-open") ? close() : open(); });
        overlay.addEventListener("click", close);
        qsa(".sidebar .nav-item").forEach(function (a) { a.addEventListener("click", function () { if (window.innerWidth < 1100) close(); }); });
        window.addEventListener("resize", function () { if (window.innerWidth >= 1100) close(); });
    }

    function setupPublicNav() {
        var toggle = qs("#publicNavToggle");
        var nav = qs("#publicNav");
        if (!toggle || !nav) return;
        toggle.addEventListener("click", function () {
            var open = nav.classList.toggle("open");
            toggle.setAttribute("aria-expanded", open ? "true" : "false");
        });
        qsa("a", nav).forEach(function (a) { a.addEventListener("click", function () { nav.classList.remove("open"); toggle.setAttribute("aria-expanded", "false"); }); });
    }

    function confirmSubmissions() {
        qsa("form[data-confirm]").forEach(function (form) {
            form.addEventListener("submit", function (event) {
                if (!window.confirm(form.dataset.confirm)) event.preventDefault();
            });
        });
    }

    function updateCountdowns() {
        var nodes = qsa("[data-deadline][data-countdown]");
        if (!nodes.length) return;
        function tick() {
            var now = Date.now();
            nodes.forEach(function (node) {
                var deadline = new Date(node.dataset.deadline);
                if (Number.isNaN(deadline.getTime())) return;
                var remaining = deadline.getTime() - now;
                if (remaining <= 0) {
                    node.textContent = "Overdue";
                    node.classList.add("deadline-overdue");
                    node.classList.remove("deadline-active");
                    return;
                }
                var totalMinutes = Math.floor(remaining / 60000);
                var days = Math.floor(totalMinutes / 1440);
                var hours = Math.floor((totalMinutes % 1440) / 60);
                var minutes = totalMinutes % 60;
                node.textContent = days > 0 ? (days + "d " + hours + "h left") : (hours > 0 ? (hours + "h " + minutes + "m left") : (minutes + "m left"));
                node.classList.add("deadline-active");
                node.classList.remove("deadline-overdue");
            });
        }
        tick();
        window.setInterval(tick, 30000);
    }

    function setupReveal() {
        var items = qsa(".reveal");
        if (!items.length) return;
        if (!("IntersectionObserver" in window)) {
            items.forEach(function (el) { el.classList.add("is-visible"); });
            return;
        }
        var obs = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (entry.isIntersecting) {
                    entry.target.classList.add("is-visible");
                    obs.unobserve(entry.target);
                }
            });
        }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
        items.forEach(function (el) { obs.observe(el); });
    }

    function setupFlashDismiss() {
        qsa(".flash-message").forEach(function (el) {
            el.addEventListener("click", function () { el.classList.add("flash-dismissed"); });
        });
    }

    function setupBrandIntro() {
        var intro = document.getElementById("brand-intro");
        if (!intro) return;
        var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        var seen = false;
        try { seen = sessionStorage.getItem("ncoet_intro_seen") === "1"; } catch (e) { seen = false; }

        function hide() {
            if (!intro || intro.classList.contains("intro-hidden")) return;
            intro.classList.add("intro-leaving");
            window.setTimeout(function () {
                intro.classList.add("intro-hidden");
                intro.classList.remove("intro-leaving");
            }, 650);
            try { sessionStorage.setItem("ncoet_intro_seen", "1"); } catch (e) {}
        }

        if (reduce || seen) {
            intro.classList.add("intro-hidden");
            return;
        }

        // Play intro once on initial app load.
        document.body.classList.add("intro-active");
        window.setTimeout(function () { document.body.classList.remove("intro-active"); }, 4000);

        var skip = document.getElementById("introSkip");
        if (skip) skip.addEventListener("click", hide);
        intro.addEventListener("click", function (e) {
            // allow clicking backdrop to skip (but not accidental immediate close on load)
            if (e.target === intro) hide();
        });
        window.addEventListener("keydown", function (e) {
            if (e.key === "Escape") hide();
        });

        // Auto transition into app (4s) then fade out.
        window.setTimeout(hide, 4000);
    }

    function setupAmbientBackground() {
        var canvas = document.getElementById("ambient-bg");
        if (!canvas || !canvas.getContext) return;
        var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        var small = window.matchMedia && window.matchMedia("(max-width: 700px)").matches;
        if (reduce) { canvas.style.display = "none"; return; }

        var ctx = canvas.getContext("2d");
        var w = 0, h = 0, dpr = Math.min(window.devicePixelRatio || 1, 2);
        var particles = [];
        var mouse = { x: null, y: null };
        var raf = null;
        var running = true;

        // Theme-matched palette (navy/teal/mint)
        var colors = [
            "rgba(22,125,112,",   // teal
            "rgba(20,45,78,",     // navy
            "rgba(95,170,155,",   // soft mint-teal
            "rgba(120,160,190,"   // soft blue
        ];

        function resize() {
            w = window.innerWidth;
            h = window.innerHeight;
            canvas.width = Math.floor(w * dpr);
            canvas.height = Math.floor(h * dpr);
            canvas.style.width = w + "px";
            canvas.style.height = h + "px";
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }

        function particleCount() {
            var area = w * h;
            var base = Math.round(area / (small ? 18000 : 14000));
            return Math.max(18, Math.min(base, small ? 34 : 70));
        }

        function createParticle(randomY) {
            var color = colors[Math.floor(Math.random() * colors.length)];
            return {
                x: Math.random() * w,
                y: randomY ? Math.random() * h : (Math.random() < 0.5 ? -10 : h + 10),
                r: 1.2 + Math.random() * 2.2,
                vx: (Math.random() - 0.5) * 0.28,
                vy: (Math.random() - 0.5) * 0.28,
                alpha: 0.18 + Math.random() * 0.28,
                color: color,
                pulse: Math.random() * Math.PI * 2,
                pulseSpeed: 0.008 + Math.random() * 0.01
            };
        }

        function initParticles() {
            particles = [];
            var count = particleCount();
            for (var i = 0; i < count; i++) particles.push(createParticle(true));
        }

        function draw() {
            if (!running) return;
            ctx.clearRect(0, 0, w, h);

            // subtle ambient wash so particles feel integrated
            var g = ctx.createLinearGradient(0, 0, w, h);
            g.addColorStop(0, "rgba(220,239,235,0.10)");
            g.addColorStop(0.5, "rgba(246,248,247,0.00)");
            g.addColorStop(1, "rgba(210,228,240,0.10)");
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, w, h);

            var maxDist = small ? 90 : 130;
            for (var i = 0; i < particles.length; i++) {
                var p = particles[i];
                p.pulse += p.pulseSpeed;
                p.x += p.vx + Math.sin(p.pulse) * 0.05;
                p.y += p.vy + Math.cos(p.pulse) * 0.05;

                // gentle mouse parallax
                if (mouse.x !== null && !small) {
                    var dxm = p.x - mouse.x;
                    var dym = p.y - mouse.y;
                    var dm = Math.sqrt(dxm * dxm + dym * dym);
                    if (dm < 140 && dm > 0) {
                        p.x += (dxm / dm) * 0.12;
                        p.y += (dym / dm) * 0.12;
                    }
                }

                if (p.x < -20) p.x = w + 20;
                if (p.x > w + 20) p.x = -20;
                if (p.y < -20) p.y = h + 20;
                if (p.y > h + 20) p.y = -20;

                var twinkle = 0.75 + Math.sin(p.pulse) * 0.25;
                var a = p.alpha * twinkle;

                // glow
                var glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 4);
                glow.addColorStop(0, p.color + (a * 0.9) + ")");
                glow.addColorStop(1, p.color + "0)");
                ctx.fillStyle = glow;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.r * 4, 0, Math.PI * 2);
                ctx.fill();

                // core dot
                ctx.fillStyle = p.color + a + ")";
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
                ctx.fill();
            }

            // connecting lines
            for (var j = 0; j < particles.length; j++) {
                for (var k = j + 1; k < particles.length; k++) {
                    var p1 = particles[j];
                    var p2 = particles[k];
                    var dx = p1.x - p2.x;
                    var dy = p1.y - p2.y;
                    var dist = Math.sqrt(dx * dx + dy * dy);
                    if (dist < maxDist) {
                        var alpha = (1 - dist / maxDist) * (small ? 0.10 : 0.14);
                        ctx.strokeStyle = "rgba(40,110,120," + alpha.toFixed(3) + ")";
                        ctx.lineWidth = 0.8;
                        ctx.beginPath();
                        ctx.moveTo(p1.x, p1.y);
                        ctx.lineTo(p2.x, p2.y);
                        ctx.stroke();
                    }
                }
            }

            raf = window.requestAnimationFrame(draw);
        }

        function onVisibility() {
            if (document.hidden) {
                running = false;
                if (raf) { window.cancelAnimationFrame(raf); raf = null; }
            } else if (!running) {
                running = true;
                raf = window.requestAnimationFrame(draw);
            }
        }

        function onMouse(e) { mouse.x = e.clientX; mouse.y = e.clientY; }
        function onLeave() { mouse.x = null; mouse.y = null; }

        resize();
        initParticles();
        raf = window.requestAnimationFrame(draw);

        window.addEventListener("resize", function () {
            var oldW = w, oldH = h;
            resize();
            if (Math.abs(oldW - w) > 120 || Math.abs(oldH - h) > 120) initParticles();
        });
        window.addEventListener("mousemove", onMouse, { passive: true });
        window.addEventListener("mouseleave", onLeave);
        document.addEventListener("visibilitychange", onVisibility);
    }

    document.addEventListener("DOMContentLoaded", function () {
        setupSidebar();
        setupPublicNav();
        confirmSubmissions();
        updateCountdowns();
        setupReveal();
        setupFlashDismiss();
        setupAmbientBackground();
        setupBrandIntro();
    });
})();
