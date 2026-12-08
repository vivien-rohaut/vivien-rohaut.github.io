// Tout le JavaScript du site. Chaque bloc vérifie que les éléments existent,
// donc ce fichier fonctionne aussi sur les pages projet.

document.addEventListener("DOMContentLoaded", () => {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* 2. Barre de progression de lecture */
  const progress = document.querySelector(".progress");
  if (progress) {
    const updateProgress = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      progress.style.width = max > 0 ? `${(window.scrollY / max) * 100}%` : "0";
    };
    window.addEventListener("scroll", updateProgress, { passive: true });
    updateProgress();
  }

  /* 3. Menu latéral : lien actif selon la section visible */
  const navLinks = document.querySelectorAll(".side-nav a");
  const sections = [...navLinks]
    .map((link) => document.querySelector(link.getAttribute("href")))
    .filter(Boolean);

  if (sections.length && "IntersectionObserver" in window) {
    const navObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          navLinks.forEach((link) => {
            link.classList.toggle("active", link.getAttribute("href") === `#${entry.target.id}`);
          });
        }
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    sections.forEach((section) => navObserver.observe(section));
  }

  /* 4. Menu mobile */
  const sidebar = document.getElementById("sidebar");
  const toggle = document.querySelector(".menu-toggle");
  if (sidebar && toggle) {
    const setMenu = (open) => {
      sidebar.classList.toggle("open", open);
      toggle.setAttribute("aria-expanded", String(open));
      toggle.textContent = open ? "✕" : "☰";
    };
    toggle.addEventListener("click", () => setMenu(!sidebar.classList.contains("open")));
    navLinks.forEach((link) => link.addEventListener("click", () => setMenu(false)));
  }

  /* 6. Images manquantes : on les masque pour garder le fond dégradé
        (utile pour le portrait, les projets et les dessins pas encore ajoutés) */
  document.querySelectorAll("img").forEach((img) => {
    const hide = () => img.classList.add("missing");
    img.addEventListener("error", hide);
    if (img.complete && img.naturalWidth === 0 && img.getAttribute("loading") !== "lazy") hide();
  });

  /* 7. Art 2D : un carrousel par série + visionneuse plein écran */
  const artGroups = [...document.querySelectorAll(".art-group")];
  if (artGroups.length) {

    /* --- Visionneuse plein écran (créée une seule fois) --- */
    const box = document.createElement("div");
    box.className = "lightbox";
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "true");
    box.setAttribute("aria-label", "Visionneuse d'images");
    box.innerHTML = `
      <button type="button" class="lb-close" aria-label="Fermer">×</button>
      <button type="button" class="lb-nav lb-prev" aria-label="Image précédente">‹</button>
      <figure class="lb-stage"><img alt=""><figcaption></figcaption></figure>
      <button type="button" class="lb-nav lb-next" aria-label="Image suivante">›</button>
      <div class="lb-footer"><span class="lb-count"></span><div class="lb-dots"></div></div>
    `;
    document.body.appendChild(box);

    const stageImg = box.querySelector(".lb-stage img");
    const caption = box.querySelector("figcaption");
    const count = box.querySelector(".lb-count");
    const dotsWrap = box.querySelector(".lb-dots");

    let slides = [];
    let dots = [];
    let index = 0;
    let swapTimer = null;
    let lastFocus = null;
    let onClose = null;

    const show = (i, animate = true) => {
      index = (i + slides.length) % slides.length;
      const slide = slides[index];
      clearTimeout(swapTimer);

      const apply = () => {
        stageImg.classList.remove("missing");
        stageImg.src = slide.src;
        stageImg.alt = slide.alt;
        caption.textContent = slide.caption;
        count.textContent = `${index + 1} / ${slides.length}`;
        dots.forEach((dot, k) => dot.classList.toggle("active", k === index));
        stageImg.classList.remove("swap");
      };

      if (animate && !reduceMotion) {
        stageImg.classList.add("swap");
        swapTimer = setTimeout(apply, 180);
      } else {
        apply();
      }
    };

    const buildDots = () => {
      dotsWrap.innerHTML = "";
      dots = slides.map((_, i) => {
        const dot = document.createElement("button");
        dot.type = "button";
        dot.className = "lb-dot";
        dot.setAttribute("aria-label", `Aller à l'image ${i + 1}`);
        dot.addEventListener("click", () => show(i));
        dotsWrap.appendChild(dot);
        return dot;
      });
      // Beaucoup d'images : on garde seulement le compteur
      dotsWrap.hidden = slides.length > 12;
    };

    stageImg.addEventListener("error", () => stageImg.classList.add("missing"));

    const isOpen = () => box.classList.contains("open");

    const openViewer = (list, start, closeCallback) => {
      slides = list;
      onClose = closeCallback;
      lastFocus = document.activeElement;
      buildDots();
      show(start, false);
      box.classList.add("open");
      document.body.style.overflow = "hidden";
      box.querySelector(".lb-close").focus();
    };

    const closeViewer = () => {
      box.classList.remove("open");
      document.body.style.overflow = "";
      if (onClose) onClose(index);
      if (lastFocus) lastFocus.focus({ preventScroll: true });
    };

    box.querySelector(".lb-close").addEventListener("click", closeViewer);
    box.querySelector(".lb-prev").addEventListener("click", () => show(index - 1));
    box.querySelector(".lb-next").addEventListener("click", () => show(index + 1));

    // Clic dans le fond sombre : fermer
    box.addEventListener("click", (event) => {
      if (event.target === box) closeViewer();
    });

    // Clavier : flèches pour naviguer, Échap pour fermer
    document.addEventListener("keydown", (event) => {
      if (!isOpen()) return;
      if (event.key === "Escape") closeViewer();
      if (event.key === "ArrowLeft") show(index - 1);
      if (event.key === "ArrowRight") show(index + 1);
    });

    // Tactile : glisser le doigt vers la gauche ou la droite
    let touchStartX = null;
    box.addEventListener("touchstart", (event) => { touchStartX = event.touches[0].clientX; }, { passive: true });
    box.addEventListener("touchend", (event) => {
      if (touchStartX === null) return;
      const dx = event.changedTouches[0].clientX - touchStartX;
      if (Math.abs(dx) > 50) show(dx < 0 ? index + 1 : index - 1);
      touchStartX = null;
    });

    /* --- Carrousels intégrés à la page (un par série) --- */
    artGroups.forEach((group) => {
      const track = group.querySelector(".car-track");
      if (!track) return;
      const items = [...track.querySelectorAll(".art")];
      if (!items.length) return;

      const prev = group.querySelector(".car-prev");
      const next = group.querySelector(".car-next");
      const counter = group.querySelector(".art-count");
      const behavior = reduceMotion ? "auto" : "smooth";

      const gap = () => parseFloat(getComputedStyle(track).columnGap) || 0;
      const step = () => items[0].getBoundingClientRect().width + gap();
      const canScroll = () => track.scrollWidth > track.clientWidth + 4;
      const atEnd = () => track.scrollLeft + track.clientWidth >= track.scrollWidth - 4;

      // Image la plus proche du centre de la zone visible
      const currentIndex = () => {
        const mid = track.scrollLeft + track.clientWidth / 2;
        let best = 0, bestDist = Infinity;
        items.forEach((item, i) => {
          const dist = Math.abs(item.offsetLeft + item.offsetWidth / 2 - mid);
          if (dist < bestDist) { best = i; bestDist = dist; }
        });
        return best;
      };

      const update = () => {
        if (!canScroll()) {
          if (counter) counter.textContent = `${items.length} ${items.length > 1 ? "images" : "image"}`;
          if (prev) prev.disabled = true;
          if (next) next.disabled = true;
          return;
        }
        const i = atEnd() ? items.length - 1 : currentIndex();
        if (counter) counter.textContent = `${i + 1} / ${items.length}`;
        if (prev) prev.disabled = track.scrollLeft <= 4;
        if (next) next.disabled = atEnd();
      };

      let ticking = false;
      track.addEventListener("scroll", () => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(() => { update(); ticking = false; });
      }, { passive: true });
      window.addEventListener("resize", update);
      update();

      if (prev) prev.addEventListener("click", () => track.scrollBy({ left: -step(), behavior }));
      if (next) next.addEventListener("click", () => track.scrollBy({ left: step(), behavior }));

      // Glisser avec la souris pour faire défiler (le tactile le fait déjà nativement)
      let dragging = false, moved = false, startX = 0, startLeft = 0;
      track.addEventListener("dragstart", (event) => event.preventDefault());
      track.addEventListener("pointerdown", (event) => {
        if (event.pointerType !== "mouse" || event.button !== 0 || !canScroll()) return;
        dragging = true;
        moved = false;
        startX = event.clientX;
        startLeft = track.scrollLeft;
      });
      window.addEventListener("pointermove", (event) => {
        if (!dragging) return;
        const dx = event.clientX - startX;
        if (!moved && Math.abs(dx) > 5) {
          moved = true;
          track.classList.add("dragging");
          track.style.scrollBehavior = "auto";
          track.style.scrollSnapType = "none";
        }
        if (moved) track.scrollLeft = startLeft - dx;
      });
      window.addEventListener("pointerup", () => {
        if (!dragging) return;
        dragging = false;
        if (moved) {
          track.classList.remove("dragging");
          track.style.scrollSnapType = "";
          track.style.scrollBehavior = "";
        }
      });
      // Après un glissement, on n'ouvre pas la visionneuse par erreur
      track.addEventListener("click", (event) => {
        if (moved) {
          event.preventDefault();
          event.stopPropagation();
          moved = false;
        }
      }, true);

      // Clic sur une image : visionneuse limitée à cette série
      items.forEach((item, i) => {
        item.querySelector(".art-btn").addEventListener("click", () => {
          const list = items.map((it) => {
            const img = it.querySelector("img");
            return { src: img.src, alt: img.alt, caption: it.querySelector(".art-btn").dataset.caption || "" };
          });
          openViewer(list, i, (last) => {
            const target = items[last];
            track.scrollTo({
              left: target.offsetLeft + target.offsetWidth / 2 - track.clientWidth / 2,
              behavior
            });
          });
        });
      });
    });
  }

  /* 8. Titres de section façon « lettres découpées » (collage zine) */
  document.querySelectorAll(".content section > h2").forEach((title) => {
    const text = title.textContent.trim();
    title.setAttribute("aria-label", text);
    title.textContent = "";
    let n = 0;
    [...text].forEach((ch) => {
      const span = document.createElement("span");
      span.setAttribute("aria-hidden", "true");
      if (ch === " ") {
        span.className = "cut-space";
      } else {
        span.className = `cut cut-${n % 5}`;
        span.textContent = ch;
        n++;
      }
      title.appendChild(span);
    });
  });

  /* 8b. Dessins décoratifs en PNG transparent, posés derrière le contenu d'une section.
        Pour en ajouter : copie ton PNG dans un dossier (ex. images/deco/) et ajoute une ligne ci-dessous.
        - section : id de la section (accueil, projets, art, cv, apropos, contact)
        - src     : chemin du PNG
        - top / bottom / left / right : position dans la section (px ou %). Ex. top: "10%", right: "-40px"
        - width   : largeur en px (la hauteur suit)
        - rotate  : inclinaison en degrés
        - opacity : de 0 à 1
        - print   : true pour un rendu « imprimé » (fond fondu avec le papier, noir et blanc adouci)
        - mobile  : false pour le cacher sur téléphone */
  const DECOS = [
    // { section: "accueil", src: "images/deco/ciseaux.png", top: "6%", right: "2%", width: 200, rotate: -12, opacity: 1, print: false, mobile: true },
    // { section: "projets", src: "images/deco/oeil.png", top: "-40px", left: "-60px", width: 160, rotate: 8, opacity: .9, print: true, mobile: false },
  ];
  DECOS.forEach((d) => {
    const host = document.getElementById(d.section);
    if (!host) return;
    const img = document.createElement("img");
    img.className = "deco" + (d.print ? " print" : "") + (d.mobile === false ? " no-mobile" : "");
    img.src = d.src;
    img.alt = "";
    img.setAttribute("aria-hidden", "true");
    img.loading = "lazy";
    img.decoding = "async";
    img.style.width = `${d.width || 160}px`;
    img.style.opacity = d.opacity ?? 1;
    img.style.setProperty("--rot", `${d.rotate || 0}deg`);
    ["top", "bottom", "left", "right"].forEach((side) => { if (d[side] !== undefined) img.style[side] = d[side]; });
    img.addEventListener("error", () => img.remove());
    host.appendChild(img);
  });

  /* 9. Bouton « retour en haut » (créé ici pour fonctionner sur toutes les pages) */
  const topBtn = document.createElement("button");
  topBtn.type = "button";
  topBtn.className = "to-top";
  topBtn.setAttribute("aria-label", "Retour en haut de la page");
  topBtn.innerHTML = "↑";
  document.body.appendChild(topBtn);
  const updateTopBtn = () => topBtn.classList.toggle("show", window.scrollY > 600);
  window.addEventListener("scroll", updateTopBtn, { passive: true });
  updateTopBtn();
  topBtn.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
  });
});
