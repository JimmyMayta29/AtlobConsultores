let allArticlesCache = [];
let currentCategory = 'all';
let currentSearchQuery = '';

document.addEventListener("DOMContentLoaded", async () => {
    // 1. Determinar si estamos en index.html o articulo.html (dinámico o estático)
    const isIndexPage = document.getElementById("articles-grid") !== null;
    const isArticlePage = document.querySelector(".article-view") !== null;

    if (isIndexPage) {
        await initRevistaIndex();
    } else if (isArticlePage) {
        const urlParams = new URLSearchParams(window.location.search);
        const slug = urlParams.get('slug');
        if (slug || !window.location.pathname.includes('/posts/')) {
            await renderSingleArticle();
        } else {
            await initRelatedArticlesForStaticPage();
        }
    }
});

/**
 * Calcula el tiempo estimado de lectura en minutos basado en el conteo de palabras (200 ppm)
 */
function calculateReadingTime(text) {
    if (!text) return 4;
    const cleanText = text
        .replace(/<[^>]*>/g, ' ')
        .replace(/[#*_`~>\[\]()-]/g, ' ')
        .trim();
    const wordCount = cleanText ? cleanText.split(/\s+/).filter(Boolean).length : 0;
    return Math.max(1, Math.ceil(wordCount / 200));
}

/**
 * Normaliza texto para búsqueda insensible a mayúsculas y acentos
 */
function normalizeStr(str) {
    if (!str) return '';
    return str
        .toString()
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .trim();
}

/**
 * Resalta las coincidencias de búsqueda en un texto
 */
function highlightText(text, query) {
    const safeText = escapeHtml(text || '');
    if (!safeText || !query) return safeText;
    const cleanQuery = escapeHtml(query.trim());
    if (!cleanQuery) return safeText;
    try {
        const escaped = cleanQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const regex = new RegExp(`(${escaped})`, 'gi');
        return safeText.replace(regex, '<mark class="search-highlight">$1</mark>');
    } catch (e) {
        return safeText;
    }
}

function sanitizeArticleHtml(html) {
    if (!html) return '';
    return String(html)
        .replace(/<\s*(script|iframe|object|embed|form|style)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
        .replace(/<\s*(script|iframe|object|embed)[^>]*\/?>/gi, '')
        .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
        .replace(/(href|src)\s*=\s*(['"])\s*javascript:[^'"]*\2/gi, '$1="#"');
}

/**
 * Inicializa la página principal de la revista con buscador y filtros
 */
async function initRevistaIndex() {
    const grid = document.getElementById("articles-grid");
    const searchInput = document.getElementById("magazine-search-input");
    const clearBtn = document.getElementById("magazine-search-clear");
    const navCategories = document.querySelectorAll(".magazine-nav-pill");

    try {
        grid.innerHTML = `
            <div style="grid-column: 1/-1; text-align: center; padding: 40px 0; color: var(--azul-principal);">
                <i class="fas fa-spinner fa-spin fa-2x" style="margin-bottom: 12px;"></i>
                <p style="font-weight: 500;">Cargando publicaciones de la Revista ATLOB...</p>
            </div>
        `;

        const response = await atlobApi.getArticles();
        if (!response.success || !response.data || (Array.isArray(response.data) && response.data.length === 0) || (response.data.articles && response.data.articles.length === 0)) {
            allArticlesCache = getFallbackArticlesList();
        } else {
            allArticlesCache = response.data.articles || response.data || [];
        }

        if (allArticlesCache.length === 0) {
            grid.innerHTML = '<p style="text-align:center; grid-column: 1/-1; padding: 40px 0;">Aún no se han publicado artículos.</p>';
            return;
        }

        // Render inicial de destacados y cuadrícula
        renderFeaturedArticle(allArticlesCache[0]);
        applyFiltersAndRender();

        // 1. Evento de Búsqueda Dinámica mientras el usuario escribe
        if (searchInput) {
            searchInput.addEventListener("input", (e) => {
                currentSearchQuery = e.target.value;
                if (clearBtn) {
                    clearBtn.style.display = currentSearchQuery.length > 0 ? "flex" : "none";
                }
                applyFiltersAndRender();
            });

            // Tecla Escape para limpiar búsqueda
            searchInput.addEventListener("keydown", (e) => {
                if (e.key === "Escape") {
                    searchInput.value = "";
                    currentSearchQuery = "";
                    if (clearBtn) clearBtn.style.display = "none";
                    applyFiltersAndRender();
                }
            });
        }

        // 2. Botón limpiar búsqueda
        if (clearBtn) {
            clearBtn.addEventListener("click", () => {
                if (searchInput) {
                    searchInput.value = "";
                    searchInput.focus();
                }
                currentSearchQuery = "";
                clearBtn.style.display = "none";
                applyFiltersAndRender();
            });
        }

        // 3. Filtrado por categorías en el cliente
        navCategories.forEach(pill => {
            pill.addEventListener("click", (e) => {
                e.preventDefault();
                const selectedCat = pill.getAttribute("data-category") || "all";
                currentCategory = selectedCat;

                navCategories.forEach(p => p.classList.remove("active"));
                pill.classList.add("active");

                applyFiltersAndRender();
            });
        });

    } catch (error) {
        console.error("Error inicializando revista:", error);
        grid.innerHTML = '<p style="text-align:center; grid-column: 1/-1; padding: 40px 0; color: #ef4444;">Ocurrió un error al cargar los artículos. Por favor, recarga la página.</p>';
    }
}

/**
 * Renderiza el artículo destacado
 */
function renderFeaturedArticle(featured) {
    const featuredContainer = document.getElementById("featured-article-container");
    if (!featuredContainer || !featured) return;

    const imageUrl = atlobApi.resolveImageUrl(featured.featuredImage || featured.thumbnailImage);
    const catName = featured.category ? featured.category.name : 'GENERAL';
    const readTime = calculateReadingTime(featured.content || featured.contentHtml || featured.excerpt || '');
    const authorName = featured.author ? featured.author.name : 'Consultoría ATLOB';
    const authorAvatar = featured.author && featured.author.avatar ? featured.author.avatar : '/img/avatar-default.svg';

    featuredContainer.innerHTML = `
        <section class="featured-post-container" style="opacity:0; transform:translateY(20px); transition: all 0.5s ease;">
            <div class="featured-post-card">
                <div class="featured-image">
                    <img src="${imageUrl}" alt="${escapeHtml(featured.title)}" loading="lazy">
                </div>
                <div class="featured-content">
                    <div class="featured-badges-row">
                        <span class="post-category-badge">DESTACADO: ${escapeHtml(catName)}</span>
                        <span class="reading-time-badge"><i class="far fa-clock"></i> ${readTime} min de lectura</span>
                    </div>
                    <h2>${escapeHtml(featured.title)}</h2>
                    <p>${escapeHtml(featured.excerpt || 'Revisa este análisis normativo y técnico elaborado por el equipo de Atlob Consultores.')}</p>
                    
                    <div class="featured-author-cta-row">
                        <div class="post-author-mini">
                            <img src="${authorAvatar}" alt="Foto de ${escapeHtml(authorName)}" class="author-mini-img" loading="lazy">
                            <span>Por <strong>${escapeHtml(authorName)}</strong></span>
                        </div>
                        <a href="articulo.html?slug=${encodeURIComponent(featured.slug)}" class="btn-pill">
                            <span>Leer artículo</span>
                            <span class="btn-pill-arrow"><i class="fas fa-arrow-right"></i></span>
                        </a>
                    </div>
                </div>
            </div>
        </section>
    `;

    setTimeout(() => {
        const el = featuredContainer.querySelector(".featured-post-container");
        if (el) {
            el.style.opacity = "1";
            el.style.transform = "translateY(0)";
        }
    }, 50);
}

/**
 * Aplica los filtros activos (búsqueda y categoría) y redibuja la cuadrícula
 */
function applyFiltersAndRender() {
    const grid = document.getElementById("articles-grid");
    const feedbackEl = document.getElementById("search-feedback");
    const featuredContainer = document.getElementById("featured-article-container");
    if (!grid) return;

    const normalizedQuery = normalizeStr(currentSearchQuery);

    // Filtrar artículos
    const filtered = allArticlesCache.filter(article => {
        // Filtro por categoría
        if (currentCategory !== 'all') {
            const artCatName = normalizeStr(article.category ? article.category.name : '');
            const artCatSlug = normalizeStr(article.category ? article.category.slug : '');
            const targetCat = normalizeStr(currentCategory);
            if (artCatName !== targetCat && artCatSlug !== targetCat) {
                return false;
            }
        }

        // Filtro por texto de búsqueda
        if (normalizedQuery) {
            const titleNorm = normalizeStr(article.title);
            const excerptNorm = normalizeStr(article.excerpt);
            const catNorm = normalizeStr(article.category ? article.category.name : '');
            const tagsNorm = article.tags && Array.isArray(article.tags) 
                ? article.tags.map(t => normalizeStr(t.name)).join(' ') 
                : '';
            const contentNorm = normalizeStr(article.content);

            const matches = titleNorm.includes(normalizedQuery) ||
                            excerptNorm.includes(normalizedQuery) ||
                            catNorm.includes(normalizedQuery) ||
                            tagsNorm.includes(normalizedQuery) ||
                            contentNorm.includes(normalizedQuery);

            if (!matches) return false;
        }

        return true;
    });

    // Controlar visibilidad del artículo destacado si se busca o filtra
    if (featuredContainer) {
        if (normalizedQuery) {
            featuredContainer.style.display = "none";
        } else if (currentCategory !== 'all') {
            featuredContainer.style.display = "none";
        } else {
            featuredContainer.style.display = "block";
        }
    }

    // Actualizar barra de estado de búsqueda
    if (feedbackEl) {
        if (normalizedQuery || currentCategory !== 'all') {
            feedbackEl.style.display = "flex";
            let statusText = `<span>Mostrando <strong>${filtered.length}</strong> artículo${filtered.length === 1 ? '' : 's'}</span>`;
            if (normalizedQuery) {
                statusText += ` para "<mark>${escapeHtml(currentSearchQuery)}</mark>"`;
            }
            if (currentCategory !== 'all') {
                statusText += ` en categoría <em>${escapeHtml(currentCategory)}</em>`;
            }
            feedbackEl.innerHTML = `
                <div class="search-feedback-content">
                    <i class="fas fa-filter"></i> ${statusText}
                </div>
                <button type="button" class="btn-clear-filters" id="btn-clear-all-filters">
                    <i class="fas fa-redo"></i> Restablecer filtros
                </button>
            `;

            const resetBtn = document.getElementById("btn-clear-all-filters");
            if (resetBtn) {
                resetBtn.addEventListener("click", resetAllFilters);
            }
        } else {
            feedbackEl.style.display = "none";
            feedbackEl.innerHTML = "";
        }
    }

    // Renderizar resultados en el grid
    if (filtered.length === 0) {
        grid.innerHTML = `
            <div class="magazine-empty-state" style="grid-column: 1/-1;">
                <div class="empty-state-icon">
                    <i class="fas fa-search"></i>
                </div>
                <h3>No se encontraron publicaciones</h3>
                <p>No encontramos artículos que coincidan con <strong>"${escapeHtml(currentSearchQuery)}"</strong>${currentCategory !== 'all' ? ` en la categoría <em>${escapeHtml(currentCategory)}</em>` : ''}.</p>
                <div class="empty-state-actions">
                    <button type="button" class="btn-pill" id="btn-empty-reset">
                        <span>Ver todos los artículos</span>
                        <span class="btn-pill-arrow"><i class="fas fa-arrow-right"></i></span>
                    </button>
                </div>
            </div>
        `;

        const emptyResetBtn = document.getElementById("btn-empty-reset");
        if (emptyResetBtn) {
            emptyResetBtn.addEventListener("click", resetAllFilters);
        }
        return;
    }

    // Dibujar tarjetas de artículos con Estimated Reading Time Badge y Author Info
    grid.innerHTML = filtered.map(article => {
        const imageUrl = atlobApi.resolveImageUrl(article.thumbnailImage || article.featuredImage);
        const dateStr = atlobApi.formatDate(article.publishedAt || article.createdAt);
        const catName = article.category ? article.category.name : 'GENERAL';
        
        // Calculate estimated reading time based on word count
        const calculatedMinutes = calculateReadingTime(article.content || article.contentHtml || article.excerpt || '');
        const readTime = article.readTime || calculatedMinutes;

        // Author details
        const authorName = article.author ? article.author.name : 'Equipo ATLOB';
        const authorAvatar = article.author && article.author.avatar ? article.author.avatar : '/img/avatar-default.svg';

        const displayTitle = normalizedQuery 
            ? highlightText(article.title, currentSearchQuery) 
            : escapeHtml(article.title);

        const displayExcerpt = normalizedQuery 
            ? highlightText(article.excerpt || '', currentSearchQuery) 
            : escapeHtml(article.excerpt || '');
        const safeSlug = encodeURIComponent(article.slug || '');
        const safeCat = escapeHtml(catName);

        return `
            <article class="magazine-post-card reveal from-bottom" data-category="${safeCat}">
                <div class="post-card-img">
                    <span class="post-category-badge">${safeCat}</span>
                    <span class="post-reading-time-pill" title="Tiempo estimado de lectura">
                        <i class="far fa-clock"></i> ${readTime} min
                    </span>
                    <img src="${imageUrl}" alt="${escapeHtml(article.title)}" loading="lazy">
                </div>
                <div class="post-card-content">
                    <div class="post-meta">
                        <span><i class="far fa-calendar"></i> ${dateStr}</span>
                        <span class="meta-separator">•</span>
                        <span class="post-read-badge"><i class="far fa-clock"></i> ${readTime} min de lectura</span>
                    </div>

                    <h3 class="post-title">
                        <a href="articulo.html?slug=${safeSlug}">${displayTitle}</a>
                    </h3>

                    <p class="post-excerpt">${displayExcerpt}</p>

                    <!-- Author Row with Avatar and Bio Link -->
                    <div class="post-card-footer">
                        <a href="articulo.html?slug=${safeSlug}#autor" class="card-author-link" title="Ver perfil del autor">
                            <img src="${authorAvatar}" alt="Foto de ${escapeHtml(authorName)}" class="author-avatar-img" loading="lazy">
                            <span class="author-name-text">${escapeHtml(authorName)}</span>
                        </a>

                        <a href="articulo.html?slug=${safeSlug}" class="post-read-more">
                            <span>Leer</span>
                            <i class="fas fa-long-arrow-alt-right"></i>
                        </a>
                    </div>
                </div>
            </article>
        `;
    }).join('');
}

/**
 * Restablece todos los filtros de búsqueda y categoría
 */
function resetAllFilters() {
    currentSearchQuery = '';
    currentCategory = 'all';

    const searchInput = document.getElementById("magazine-search-input");
    if (searchInput) {
        searchInput.value = '';
    }

    const clearBtn = document.getElementById("magazine-search-clear");
    if (clearBtn) {
        clearBtn.style.display = 'none';
    }

    const navCategories = document.querySelectorAll(".magazine-nav-pill");
    navCategories.forEach(p => {
        if (p.getAttribute("data-category") === "all") {
            p.classList.add("active");
        } else {
            p.classList.remove("active");
        }
    });

    applyFiltersAndRender();
}

/**
 * Sanitiza texto contra XSS simple
 */
function escapeHtml(text) {
    if (!text) return '';
    return text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

/**
 * Renderiza el artículo individual
 */
async function renderSingleArticle() {
    // Obtener el slug de la URL
    const urlParams = new URLSearchParams(window.location.search);
    const slug = urlParams.get('slug');

    if (!slug) {
        document.querySelector('.article-body').innerHTML = '<h2>Artículo no especificado</h2><p>Regresa a la revista para seleccionar uno.</p>';
        return;
    }

    try {
        const response = await atlobApi.getArticleBySlug(slug);
        let article = (response && response.success && response.data) ? response.data : null;

        if (!article) {
            article = getFallbackArticlesList().find(item => item.slug === slug) || null;
        }

        if (!article) {
            document.querySelector('.article-body').innerHTML = '<h2>Artículo no encontrado</h2><p>Es posible que haya sido eliminado o no exista. <a href="/revista/index.html">Volver a la Revista ATLOB</a>.</p>';
            return;
        }
        
        // Rellenar cabecera
        const header = document.querySelector('.article-header');
        const rawBgImg = atlobApi.resolveImageUrl(article.featuredImage || article.thumbnailImage);
        const bgImg = /^(\/|https:\/\/)/.test(rawBgImg) ? rawBgImg.replace(/['"()\\]/g, '') : '/img/tech_cloud_1775951834123.png';
        header.style.backgroundImage = `linear-gradient(rgba(10, 42, 71, 0.8), rgba(10, 42, 71, 0.9)), url('${bgImg}')`;
        
        const catName = article.category ? article.category.name : 'GENERAL';
        document.querySelector('.article-badge').textContent = catName;
        document.querySelector('.article-header-content h1').textContent = article.title;
        document.title = `${article.title} — Revista ATLOB`;

        // Calculate accurate reading time based on content word count
        const calcReadTime = calculateReadingTime(article.contentHtml || article.content || article.excerpt || '');
        const readTime = article.readTime || calcReadTime;

        // Author metadata
        const author = article.author || {
            name: 'Equipo Editorial ATLOB',
            role: 'Consultores Contables & Tributarios',
            avatar: '/img/avatar-default.svg',
            bio: 'Especialistas en contabilidad y tributación con experiencia en normativa SUNAT, orden contable y aplicación práctica del PCGE y NIIF.'
        };
        const authorName = author.name || 'Consultor ATLOB';
        const authorRole = author.role || 'Especialista Tributario y Contable';
        const authorAvatar = author.avatar || '/img/avatar-default.svg';
        const authorBio = author.bio || 'Especialista con trayectoria en asesoría contable empresarial, gestión preventiva y liquidación de impuestos en el Perú.';
        
        // Meta info header
        const metaSpans = document.querySelectorAll('.article-meta span:not(.divider)');
        if(metaSpans.length >= 3) {
            metaSpans[0].innerHTML = `<i class="far fa-calendar"></i> ${atlobApi.formatDate(article.publishedAt || article.createdAt)}`;
            metaSpans[1].innerHTML = `<i class="far fa-clock"></i> ${readTime} min de lectura`;
            metaSpans[2].innerHTML = `<i class="far fa-user"></i> <a href="#autor" style="color:inherit; text-decoration: underline;">${escapeHtml(authorName)}</a>`;
        }

        // Rellenar contenido sanitizado contra XSS
        const bodyContent = sanitizeArticleHtml(article.contentHtml || article.content);

        // Author Biography Profile Card appended to article body
        const authorProfileHTML = `
            <div class="article-author-profile" id="autor">
                <div class="author-profile-card">
                    <div class="author-avatar-col">
                        <img src="${authorAvatar}" alt="Foto de ${escapeHtml(authorName)}" class="author-profile-img" loading="lazy">
                    </div>
                    <div class="author-info-col">
                        <span class="author-label"><i class="fas fa-feather-alt"></i> ESCRITO POR</span>
                        <h3 class="author-name">${escapeHtml(authorName)}</h3>
                        <span class="author-role">${escapeHtml(authorRole)}</span>
                        <p class="author-bio">${escapeHtml(authorBio)}</p>
                        <div class="author-actions">
                            <a href="https://wa.me/51940781298?text=Hola,%20le%C3%AD%20el%20art%C3%ADculo%20'${encodeURIComponent(article.title)}'%20en%20Revista%20ATLOB%20y%20quisiera%20una%20consulta" target="_blank" rel="noopener noreferrer" class="btn-author-contact">
                                <i class="fab fa-whatsapp"></i> Consultar directamente con este especialista
                            </a>
                        </div>
                    </div>
                </div>
            </div>
        `;

        document.querySelector('.article-body').innerHTML = bodyContent + authorProfileHTML;

        // Actualizar sidebar author widget si existe
        const sidebarAuthor = document.querySelector('.widget-author');
        if (sidebarAuthor) {
            sidebarAuthor.innerHTML = `
                <h3>Sobre el Autor</h3>
                <div class="sidebar-author-box">
                    <img src="${authorAvatar}" alt="${escapeHtml(authorName)}" class="sidebar-author-img" loading="lazy">
                    <div>
                        <strong>${escapeHtml(authorName)}</strong>
                        <span class="sidebar-author-role">${escapeHtml(authorRole)}</span>
                    </div>
                </div>
                <p>${escapeHtml(authorBio)}</p>
            `;
        }

        // Renderizar widget de artículos relacionados en el sidebar
        await renderRelatedArticlesSidebar(article);

        // Notify reading progress indicator to recalculate dimensions and metadata
        if (typeof window.refreshReadingProgress === 'function') {
            window.refreshReadingProgress();
        } else {
            window.dispatchEvent(new CustomEvent('atlob_article_rendered', { detail: { article } }));
        }

    } catch (error) {
        console.error("Error renderizando artículo:", error);
        document.querySelector('.article-body').innerHTML = '<h2>Error al cargar</h2><p>Inténtalo nuevamente más tarde.</p>';
    }
}

/**
 * Retorna lista de respaldo con publicaciones oficiales de la Revista ATLOB
 */
function getFallbackArticlesList() {
    return [
        {
            id: 1,
            title: 'Cronograma de Vencimientos SUNAT 2026',
            slug: 'cronograma-vencimientos-sunat-2026',
            excerpt: 'Recomendaciones prácticas para cumplir puntualmente con la declaración del IGV y Renta mensual según el último dígito de tu RUC y el cronograma oficial de SUNAT.',
            contentHtml: `<p>La administración tributaria publica anualmente en su portal institucional el cronograma oficial de obligaciones mensuales (PDT 621 / Declara Fácil) según el último dígito del RUC.</p>
<h2>1. Fechas para Buenos Contribuyentes</h2>
<p>Si tu empresa cuenta con la condición de Buen Contribuyente o UESP, dispones de una fecha especial extendida en el cronograma oficial de SUNAT.</p>
<h2>2. Recomendaciones de Atlob Consultores</h2>
<p>Para evitar contingencias con el sistema <strong>SIRE</strong> (Sistema Integrado de Registros Electrónicos), recomendamos conciliar tus comprobantes de compras y ventas al menos 48 horas antes del vencimiento.</p>
<p>Consulta el cronograma oficial directamente en <a href="https://www.sunat.gob.pe/orientacion/cronogramas/2026/cObligacionMensual2026.html" target="_blank" rel="noopener noreferrer">SUNAT — Cronograma de Obligaciones Mensuales 2026</a>.</p>`,
            featuredImage: '/img/tech_cloud_1775951834123.png',
            thumbnailImage: '/img/tech_cloud_1775951834123.png',
            readTime: 4,
            categoryId: 1,
            category: { id: 1, name: 'Tributario', slug: 'tributario', color: '#2563eb' },
            tags: [{ slug: 'sunat', name: 'SUNAT' }, { slug: 'igv', name: 'IGV' }, { slug: 'multas', name: 'Multas' }],
            publishedAt: '2026-04-20T00:00:00.000Z'
        },
        {
            id: 2,
            title: 'Asiento Contable por Compra de Computadora (Laptop)',
            slug: 'asiento-contable-compra-computadora',
            excerpt: 'Guía paso a paso para el registro contable de adquisición de equipos informáticos, análisis de activo fijo vs gasto según el PCGE y el Reglamento de la LIR.',
            contentHtml: `<p>La adquisición de equipos de cómputo requiere evaluar si corresponde registrarlo como activo fijo (Propiedad, Planta y Equipo - cuenta 336) o como gasto del periodo según el artículo 23° del Reglamento de la Ley del Impuesto a la Renta (límite referencial de 1/4 de UIT).</p>
<h2>Tratamiento Contable y Tributario</h2>
<p>Para bienes que superan el cuarto de UIT y tienen vida útil mayor a un año, el registro inicial utiliza la cuenta <strong>3361 Equipos de procesamiento de información</strong>, el crédito fiscal en la <strong>4011 IGV</strong> y la obligación en la <strong>4654 Propiedad, planta y equipo</strong>.</p>
<p><a href="/revista/posts/asiento-contable-compra-computadora.html">Ver caso práctico completo con tabla de asientos contables →</a></p>`,
            featuredImage: '/img/tech_automation_1775951818804.png',
            thumbnailImage: '/img/tech_automation_1775951818804.png',
            readTime: 6,
            categoryId: 2,
            category: { id: 2, name: 'Contabilidad', slug: 'contabilidad', color: '#059669' },
            tags: [{ slug: 'pcge', name: 'PCGE' }, { slug: 'casos-practicos', name: 'Casos Prácticos' }, { slug: 'renta', name: 'Renta' }],
            publishedAt: '2026-04-14T00:00:00.000Z'
        },
        {
            id: 3,
            title: 'Bancarización y Medios de Pago: Cuidados para el Crédito Fiscal IGV',
            slug: 'reforma-tributaria-igv-bancarizacion-2026',
            excerpt: 'Conoce los criterios vigentes sobre bancarización obligatoria y los requisitos para no perder el crédito fiscal del IGV ni la deducibilidad del gasto.',
            contentHtml: `<p>Conforme a la Ley para la Lucha contra la Evasión y para la Formalización de la Economía (TUO D.S. N° 150-2007-EF y modificatorias), toda obligación igual o superior a <strong>S/ 2,000 o US$ 500</strong> debe cancelarse utilizando medios de pago del sistema financiero.</p>
<h2>Requisitos para sustentar costo, gasto y crédito fiscal</h2>
<ul>
<li>Utilizar transferencias, depósitos en cuenta, cheques no negociables o tarjetas a nombre del proveedor.</li>
<li>Conservar el comprobante bancario vinculado cronológicamente al registro de compras electrónico en el SIRE.</li>
</ul>`,
            featuredImage: '/img/tech_intelligence_1775951847405.png',
            thumbnailImage: '/img/tech_intelligence_1775951847405.png',
            readTime: 5,
            categoryId: 1,
            category: { id: 1, name: 'Tributario', slug: 'tributario', color: '#2563eb' },
            tags: [{ slug: 'sunat', name: 'SUNAT' }, { slug: 'igv', name: 'IGV' }, { slug: 'multas', name: 'Multas' }],
            publishedAt: '2026-04-18T00:00:00.000Z'
        },
        {
            id: 4,
            title: 'Cierre Contable Anual y Conciliación con el Balance de Comprobación',
            slug: 'cierre-contable-balance-comprobacion',
            excerpt: 'Guía metodológica para elaborar el balance de comprobación y formular los asientos de cierre contable conforme al PCGE.',
            contentHtml: `<p>El proceso de cierre del ejercicio económico requiere conciliar los saldos de mayor y auxiliares, ajustar diferencias de cambio (NIC 21) y validar las provisiones de cobranza dudosa y depreciación antes de formular los estados financieros.</p>
<h2>Pasos clave del cierre</h2>
<ol>
<li>Conciliación bancaria y verificación de detracciones pendientes.</li>
<li>Validación de existencias y costo de ventas (NIC 2).</li>
<li>Asientos de traslado de saldos de las cuentas de resultados (elementos 6, 7 y 8) hacia la cuenta 59.</li>
</ol>`,
            featuredImage: '/img/tech_security_1775951860932.png',
            thumbnailImage: '/img/tech_security_1775951860932.png',
            readTime: 7,
            categoryId: 2,
            category: { id: 2, name: 'Contabilidad', slug: 'contabilidad', color: '#059669' },
            tags: [{ slug: 'pcge', name: 'PCGE' }, { slug: 'niif', name: 'NIIF' }, { slug: 'casos-practicos', name: 'Casos Prácticos' }],
            publishedAt: '2026-04-10T00:00:00.000Z'
        },
        {
            id: 5,
            title: 'Cálculo de Beneficios Sociales: CTS y Gratificaciones en MYPE y Régimen General',
            slug: 'calculo-beneficios-sociales-cts-gratificaciones',
            excerpt: 'Aprende a liquidar la CTS y gratificaciones con criterios prácticos y diferencias clave entre Micro, Pequeña y Gran Empresa.',
            contentHtml: `<p>Liquidar correctamente la Compensación por Tiempo de Servicios (CTS) y las gratificaciones legales evita contingencias ante SUNAFIL y asegura una gestión ordenada en PLAME.</p>
<h2>Diferencias según régimen laboral</h2>
<ul>
<li><strong>Régimen General:</strong> Gratificación íntegra (julio y diciembre) más bonificación extraordinaria y CTS equivalente a un sueldo al año.</li>
<li><strong>Pequeña Empresa (REMYPE):</strong> Medio sueldo por concepto de gratificación y 15 remuneraciones diarias por año de servicios en CTS (tope 90 remuneraciones).</li>
<li><strong>Microempresa (REMYPE):</strong> No obliga el pago de CTS ni gratificaciones legales, correspondiendo 15 días de descanso vacacional.</li>
</ul>`,
            featuredImage: '/img/hero_services_1775954528898.png',
            thumbnailImage: '/img/hero_services_1775954528898.png',
            readTime: 6,
            categoryId: 4,
            category: { id: 4, name: 'Laboral', slug: 'laboral', color: '#dc2626' },
            tags: [{ slug: 'planillas', name: 'Planillas' }, { slug: 'plame', name: 'PLAME' }, { slug: 'casos-practicos', name: 'Casos Prácticos' }],
            publishedAt: '2026-04-05T00:00:00.000Z'
        },
        {
            id: 6,
            title: 'Auditoría Tributaria Preventiva: Inconsistencias Frecuentes en el SIRE SUNAT',
            slug: 'auditoria-tributaria-preventiva-sire-sunat',
            excerpt: 'Detecta y corrige discrepancias entre el RVIE/RCE del SIRE y tu contabilidad antes de que la SUNAT emita cartas inductivas.',
            contentHtml: `<p>El Sistema Integrado de Registros Electrónicos (SIRE) permite a la SUNAT contrastar en línea los comprobantes de pago electrónicos contra las declaraciones mensuales en PDT 621 / Declara Fácil.</p>
<h2>Inconsistencias frecuentes a revisar</h2>
<ul>
<li>Notas de crédito de periodos anteriores no reflejadas correctamente en la propuesta del RVIE.</li>
<li>Comprobantes de compras pagados sin medio de pago bancarizado cuando superan S/ 2,000 o US$ 500.</li>
<li>Diferencias entre el tipo de cambio de emisión y el de anotación en operaciones en moneda extranjera.</li>
</ul>`,
            featuredImage: '/img/hero_about_us_1775954475087.png',
            thumbnailImage: '/img/hero_about_us_1775954475087.png',
            readTime: 5,
            categoryId: 3,
            category: { id: 3, name: 'Auditoría', slug: 'auditoria', color: '#d97706' },
            tags: [{ slug: 'sunat', name: 'SUNAT' }, { slug: 'multas', name: 'Multas' }, { slug: 'casos-practicos', name: 'Casos Prácticos' }],
            publishedAt: '2026-04-02T00:00:00.000Z'
        }
    ];
}

/**
 * Renderiza el widget de artículos relacionados en el sidebar de artículos individuales
 * Algoritmo:
 * 1. Excluye el artículo actual
 * 2. Asigna puntuación: Coincidencia de Categoría (+3 pts), Etiquetas compartidas (+2 pts c/u)
 * 3. Fallback / desempate por fecha más reciente (publishedAt)
 * 4. Genera tarjetas visuales con miniatura, tiempo de lectura y badge de categoría
 */
async function renderRelatedArticlesSidebar(currentArticle) {
    const container = document.getElementById("related-articles-container");
    if (!container) return;

    // Render skeleton placeholders
    container.innerHTML = `
        <div class="related-skeleton-card">
            <div class="related-skeleton-thumb"></div>
            <div class="related-skeleton-line"></div>
            <div class="related-skeleton-line short"></div>
        </div>
        <div class="related-skeleton-card">
            <div class="related-skeleton-thumb"></div>
            <div class="related-skeleton-line"></div>
            <div class="related-skeleton-line short"></div>
        </div>
    `;

    try {
        let articles = [];
        if (allArticlesCache && allArticlesCache.length > 0) {
            articles = allArticlesCache;
        } else {
            const res = await atlobApi.getArticles({ limit: 20 });
            if (res && res.success && res.data) {
                articles = res.data.articles || res.data || [];
                allArticlesCache = articles;
            }
        }

        // Fallback default list if API returned empty
        if (!articles || articles.length === 0) {
            articles = getFallbackArticlesList();
        }

        // 1. Filtrar excluyendo el artículo actual
        const currentSlug = (currentArticle.slug || '').toLowerCase().trim();
        const currentTitle = normalizeStr(currentArticle.title || '');
        const currentId = currentArticle.id;

        const candidates = articles.filter(item => {
            if (currentId && item.id === currentId) return false;
            if (currentSlug && (item.slug || '').toLowerCase().trim() === currentSlug) return false;
            if (currentTitle && normalizeStr(item.title || '') === currentTitle) return false;
            return true;
        });

        if (candidates.length === 0) {
            container.innerHTML = `
                <div class="related-empty-state">
                    <i class="fas fa-newspaper fa-2x"></i>
                    <p>No hay otros artículos disponibles por ahora.</p>
                </div>
            `;
            return;
        }

        // 2. Extraer categoría y tags del artículo actual
        const currentCat = currentArticle.category;
        const currentCatSlug = currentCat ? normalizeStr(currentCat.slug || currentCat.name || '') : '';
        const currentTags = Array.isArray(currentArticle.tags)
            ? currentArticle.tags.map(t => normalizeStr(typeof t === 'string' ? t : (t.slug || t.name || '')))
            : [];

        // 3. Puntuación de afinidad
        const scoredCandidates = candidates.map(candidate => {
            let score = 0;
            let matchReason = '';

            const candCat = candidate.category;
            const candCatSlug = candCat ? normalizeStr(candCat.slug || candCat.name || '') : '';

            // Match de categoría (+3 puntos)
            const isCategoryMatch = Boolean(currentCatSlug && candCatSlug && currentCatSlug === candCatSlug);
            if (isCategoryMatch) {
                score += 3;
                matchReason = 'Misma categoría';
            }

            // Match de etiquetas compartidas (+2 puntos cada una)
            const candTags = Array.isArray(candidate.tags)
                ? candidate.tags.map(t => normalizeStr(typeof t === 'string' ? t : (t.slug || t.name || '')))
                : [];

            let sharedTagCount = 0;
            candTags.forEach(t => {
                if (currentTags.includes(t)) {
                    score += 2;
                    sharedTagCount++;
                }
            });

            if (sharedTagCount > 0) {
                if (isCategoryMatch) {
                    matchReason = `Categoría & ${sharedTagCount} tema${sharedTagCount > 1 ? 's' : ''}`;
                } else {
                    matchReason = `${sharedTagCount} tema${sharedTagCount > 1 ? 's' : ''} en común`;
                }
            }

            const pubDate = new Date(candidate.publishedAt || candidate.createdAt || Date.now()).getTime();

            return {
                article: candidate,
                score,
                matchReason,
                timestamp: isNaN(pubDate) ? 0 : pubDate
            };
        });

        // 4. Ordenar: mayor afinidad primero; si empatan o son 0, más recientes primero (recent fallback)
        scoredCandidates.sort((a, b) => {
            if (b.score !== a.score) {
                return b.score - a.score;
            }
            return b.timestamp - a.timestamp;
        });

        // Tomar los 3 artículos más relevantes
        const selected = scoredCandidates.slice(0, 3);

        // Determinar ruta base a articulo.html
        const isInsidePosts = window.location.pathname.includes('/posts/');
        const articlePageBase = isInsidePosts ? '../articulo.html' : 'articulo.html';

        // 5. Renderizar tarjetas visuales
        container.innerHTML = selected.map(item => {
            const art = item.article;
            const imgUrl = atlobApi.resolveImageUrl(art.thumbnailImage || art.featuredImage || '/img/tech_cloud_1775951834123.png');
            const catObj = art.category || {};
            const catName = catObj.name || (art.categoryId === 1 ? 'Tributario' : art.categoryId === 2 ? 'Contabilidad' : art.categoryId === 3 ? 'Auditoría' : art.categoryId === 4 ? 'Laboral' : 'REVISTA');
            const catColor = catObj.color || '#0f3d66';
            const readTime = art.readTime || calculateReadingTime(art.contentHtml || art.content || art.excerpt || '');
            const dateStr = atlobApi.formatDate(art.publishedAt || art.createdAt || new Date());
            const articleUrl = `${articlePageBase}?slug=${encodeURIComponent(art.slug)}`;

            const matchBadge = item.score > 0
                ? `<span class="related-card-match" title="Afinidad temática"><i class="fas fa-check-circle"></i> ${escapeHtml(item.matchReason)}</span>`
                : '';

            return `
                <a href="${articleUrl}" class="related-article-card" title="Leer: ${escapeHtml(art.title)}">
                    <div class="related-card-thumb-wrap">
                        <img src="${imgUrl}" alt="${escapeHtml(art.title)}" class="related-card-thumb-img" loading="lazy">
                        <span class="related-card-badge" style="background: ${catColor};">${escapeHtml(catName)}</span>
                        ${matchBadge}
                        <span class="related-card-readtime" title="Tiempo de lectura">
                            <i class="far fa-clock"></i> ${readTime} min
                        </span>
                    </div>
                    <div class="related-card-body">
                        <h4 class="related-card-title">${escapeHtml(art.title)}</h4>
                        <div class="related-card-meta">
                            <div class="related-card-meta-left">
                                <span class="related-card-date"><i class="far fa-calendar-alt"></i> ${dateStr}</span>
                            </div>
                            <span class="related-card-arrow"><i class="fas fa-arrow-right"></i></span>
                        </div>
                    </div>
                </a>
            `;
        }).join('');

    } catch (err) {
        console.error("Error al cargar artículos relacionados:", err);
        container.innerHTML = `
            <div class="related-empty-state">
                <i class="fas fa-exclamation-circle fa-2x"></i>
                <p>No fue posible cargar los artículos relacionados.</p>
            </div>
        `;
    }
}

/**
 * Inicializa el widget de artículos relacionados para páginas estáticas en /revista/posts/
 */
async function initRelatedArticlesForStaticPage() {
    const container = document.getElementById("related-articles-container");
    if (!container) return;

    const badgeEl = document.querySelector('.article-badge');
    const titleEl = document.querySelector('.article-header h1');
    const path = window.location.pathname;
    const slugMatch = path.match(/\/posts\/([^\/.]+)/);
    const slug = slugMatch ? slugMatch[1] : '';

    const currentArticle = {
        slug: slug,
        title: titleEl ? titleEl.textContent.trim() : '',
        category: {
            name: badgeEl ? badgeEl.textContent.trim() : 'Contabilidad',
            slug: badgeEl ? normalizeStr(badgeEl.textContent.trim()) : 'contabilidad'
        },
        tags: []
    };

    if (slug.includes('asiento-contable')) {
        currentArticle.category = { name: 'Contabilidad', slug: 'contabilidad' };
        currentArticle.tags = ['pcge', 'casos-practicos', 'renta'];
    } else if (slug.includes('cronograma-vencimientos')) {
        currentArticle.category = { name: 'Tributario', slug: 'tributario' };
        currentArticle.tags = ['sunat', 'igv', 'multas'];
    }

    await renderRelatedArticlesSidebar(currentArticle);
}
