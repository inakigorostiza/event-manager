// ─── Types ──────────────────────────────────────────────────────

export interface ElementInfo {
  tagName: string;
  id: string;
  className: string;
  textContent: string;
  href?: string;
  src?: string;
  type?: string;
  role?: string;
  ariaLabel?: string;
  formId?: string;
  formAction?: string;
  formName?: string;
  videoSrc?: string;
  videoDuration?: number;
  dataset: Record<string, string>;
  ancestors: AncestorInfo[];
  pageUrl: string;
  pageDomain: string;
}

export interface AncestorInfo {
  tagName: string;
  id: string;
  className: string;
  href?: string;
  action?: string;
  role?: string;
}

export interface DetectedParam {
  name: string;
  type: 'string' | 'number' | 'boolean';
  required: boolean | 'rec';
  example_value: string;
  description: string;
}

export interface DetectedEvent {
  eventName: string;
  eventType: 'ENHANCED_MEASUREMENT' | 'RECOMMENDED' | 'CUSTOM';
  confidence: 'high' | 'medium' | 'low';
  parameters: DetectedParam[];
  reasoning: string;
}

// ─── Helpers ────────────────────────────────────────────────────

const FILE_EXTENSIONS = new Set([
  'pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx',
  'zip', 'rar', 'gz', 'tar', '7z',
  'csv', 'txt', 'rtf', 'odt', 'ods',
  'mp3', 'wav', 'mp4', 'avi', 'mov', 'mkv',
  'exe', 'dmg', 'apk', 'msi',
]);

const CART_KEYWORDS = /add\s*to\s*(cart|bag|basket)|buy\s*now|comprar/i;
const CHECKOUT_KEYWORDS = /check\s*out|proceed\s*to\s*(payment|checkout)|finalizar\s*compra/i;
const LOGIN_KEYWORDS = /log\s*in|sign\s*in|iniciar\s*sesi[oó]n/i;
const SIGNUP_KEYWORDS = /sign\s*up|register|create\s*account|registrarse/i;
const SHARE_KEYWORDS = /share|compartir/i;
const WISHLIST_KEYWORDS = /add\s*to\s*wish\s*list|save\s*for\s*later|favorit/i;

const SOCIAL_PLATFORMS: Record<string, string> = {
  twitter: 'Twitter', 'x.com': 'Twitter',
  facebook: 'Facebook', 'fb.com': 'Facebook',
  linkedin: 'LinkedIn',
  pinterest: 'Pinterest',
  whatsapp: 'WhatsApp',
  telegram: 'Telegram',
  reddit: 'Reddit',
  email: 'Email', mailto: 'Email',
};

const VIDEO_PROVIDERS: Record<string, string> = {
  'youtube.com': 'youtube', 'youtu.be': 'youtube',
  'vimeo.com': 'vimeo',
  'dailymotion.com': 'dailymotion',
  'wistia.com': 'wistia',
};

function p(name: string, type: 'string' | 'number' | 'boolean', required: boolean | 'rec', value: string, desc: string): DetectedParam {
  return { name, type, required, example_value: value, description: desc };
}

function getTextHint(el: ElementInfo): string {
  return (el.ariaLabel || el.textContent || '').trim().substring(0, 120);
}

function getDomain(url: string): string {
  try { return new URL(url).hostname; } catch { return ''; }
}

function getFileExtension(url: string): string {
  try {
    const pathname = new URL(url).pathname;
    const dot = pathname.lastIndexOf('.');
    if (dot === -1) return '';
    return pathname.substring(dot + 1).toLowerCase().split('?')[0];
  } catch { return ''; }
}

function getFileName(url: string): string {
  try {
    const pathname = new URL(url).pathname;
    return pathname.substring(pathname.lastIndexOf('/') + 1);
  } catch { return ''; }
}

function findAncestor(el: ElementInfo, tag: string): AncestorInfo | undefined {
  return el.ancestors.find((a) => a.tagName === tag.toUpperCase());
}

function matchesSocial(text: string, className: string, href?: string): string | null {
  const combined = `${text} ${className} ${href || ''}`.toLowerCase();
  for (const [keyword, platform] of Object.entries(SOCIAL_PLATFORMS)) {
    if (combined.includes(keyword)) return platform;
  }
  return null;
}

function detectProductContext(el: ElementInfo): { name?: string; price?: string } | null {
  // Look for schema.org product data or common data attributes
  for (const anc of el.ancestors) {
    const cls = anc.className.toLowerCase();
    if (cls.includes('product') || anc.role === 'listitem') {
      return { name: el.dataset['productName'] || el.dataset['name'] || undefined };
    }
  }
  // Check data attributes on the element itself
  if (el.dataset['productId'] || el.dataset['itemId'] || el.dataset['sku']) {
    return {
      name: el.dataset['productName'] || el.dataset['name'] || el.dataset['itemName'] || undefined,
      price: el.dataset['price'] || el.dataset['productPrice'] || undefined,
    };
  }
  return null;
}

// ─── Main Detector ──────────────────────────────────────────────

export function detectEvent(el: ElementInfo): DetectedEvent {
  const text = getTextHint(el);
  const href = el.href || '';
  const combined = `${text} ${el.className} ${el.ariaLabel || ''}`;

  // 1. File download link
  if (href) {
    const ext = getFileExtension(href);
    if (ext && FILE_EXTENSIONS.has(ext)) {
      return {
        eventName: 'file_download',
        eventType: 'ENHANCED_MEASUREMENT',
        confidence: 'high',
        parameters: [
          p('file_extension', 'string', false, ext, 'Extension of the downloaded file.'),
          p('file_name', 'string', false, getFileName(href), 'Name of the downloaded file.'),
          p('link_text', 'string', false, text, 'Visible text of the download link.'),
          p('link_url', 'string', false, href, 'Full URL of the file.'),
        ],
        reasoning: `Link points to a .${ext} file — detected as file download.`,
      };
    }
  }

  // 2. Video element
  if (el.tagName === 'VIDEO' || findAncestor(el, 'video')) {
    const videoSrc = el.videoSrc || el.src || href || '';
    const domain = getDomain(videoSrc);
    const provider = Object.entries(VIDEO_PROVIDERS).find(([k]) => domain.includes(k))?.[1] || 'html5';
    return {
      eventName: 'video_start',
      eventType: 'ENHANCED_MEASUREMENT',
      confidence: 'high',
      parameters: [
        p('video_current_time', 'number', false, '0', 'Seconds into the video when event fired.'),
        p('video_duration', 'number', false, String(el.videoDuration || 0), 'Total duration of the video in seconds.'),
        p('video_percent', 'number', false, '0', 'Percentage of video watched.'),
        p('video_provider', 'string', false, provider, 'Video provider.'),
        p('video_title', 'string', false, el.ariaLabel || el.dataset['title'] || '', 'Title of the video.'),
        p('video_url', 'string', false, videoSrc, 'URL of the video.'),
        p('visible', 'boolean', false, 'true', 'Whether video player is in viewport.'),
      ],
      reasoning: `Clicked a <video> element — detected as video_start.`,
    };
  }

  // 3. YouTube / Vimeo iframes
  if (el.tagName === 'IFRAME' && el.src) {
    const domain = getDomain(el.src);
    const provider = Object.entries(VIDEO_PROVIDERS).find(([k]) => domain.includes(k))?.[1];
    if (provider) {
      return {
        eventName: 'video_start',
        eventType: 'ENHANCED_MEASUREMENT',
        confidence: 'high',
        parameters: [
          p('video_provider', 'string', false, provider, 'Video provider.'),
          p('video_url', 'string', false, el.src, 'URL of the video.'),
          p('video_title', 'string', false, el.ariaLabel || '', 'Title of the video.'),
        ],
        reasoning: `Clicked a ${provider} embed iframe — detected as video_start.`,
      };
    }
  }

  // 4. Form submit button
  const parentForm = findAncestor(el, 'form');
  if (parentForm && (
    (el.tagName === 'BUTTON' && (el.type === 'submit' || !el.type)) ||
    (el.tagName === 'INPUT' && el.type === 'submit')
  )) {
    return {
      eventName: 'form_submit',
      eventType: 'ENHANCED_MEASUREMENT',
      confidence: 'high',
      parameters: [
        p('form_id', 'string', false, parentForm.id || '', 'ID attribute of the form element.'),
        p('form_name', 'string', false, el.formName || '', 'Name or title of the form.'),
        p('form_destination', 'string', false, parentForm.action || el.formAction || '', 'URL the form submits to.'),
        p('form_submit_text', 'string', false, text, 'Text of the submit button.'),
      ],
      reasoning: `Submit button inside a <form> — detected as form_submit.`,
    };
  }

  // 5. Form element interaction (form_start)
  if (el.tagName === 'FORM' || parentForm) {
    const form = parentForm || { id: el.id, action: el.formAction || '', className: '' };
    return {
      eventName: 'form_start',
      eventType: 'ENHANCED_MEASUREMENT',
      confidence: 'medium',
      parameters: [
        p('form_id', 'string', false, form.id || '', 'ID attribute of the form element.'),
        p('form_name', 'string', false, el.formName || '', 'Name or title of the form.'),
        p('form_destination', 'string', false, (form as any).action || el.formAction || '', 'URL the form submits to.'),
      ],
      reasoning: `Interaction with a form element — detected as form_start.`,
    };
  }

  // 6. Search input
  if (
    (el.tagName === 'INPUT' && el.type === 'search') ||
    el.role === 'search' ||
    el.ancestors.some((a) => a.role === 'search')
  ) {
    return {
      eventName: 'search',
      eventType: 'RECOMMENDED',
      confidence: 'high',
      parameters: [
        p('search_term', 'string', true, '', 'Search term entered.'),
      ],
      reasoning: `Search input or search-role container — detected as search event.`,
    };
  }

  // 7. E-commerce: Add to cart
  if (CART_KEYWORDS.test(combined)) {
    const product = detectProductContext(el);
    const params: DetectedParam[] = [
      p('currency', 'string', 'rec', 'USD', 'Currency ISO 4217.'),
      p('value', 'number', false, '', 'Monetary value.'),
      p('items', 'array', true, '[{"item_id":"","item_name":""}]', 'Items added (Array of item objects).'),
    ];
    return {
      eventName: 'add_to_cart',
      eventType: 'RECOMMENDED',
      confidence: 'high',
      parameters: params,
      reasoning: `Button text "${text}" matches cart keywords — detected as add_to_cart.${product?.name ? ` Product: ${product.name}` : ''}`,
    };
  }

  // 8. E-commerce: Add to wishlist
  if (WISHLIST_KEYWORDS.test(combined)) {
    return {
      eventName: 'add_to_wishlist',
      eventType: 'RECOMMENDED',
      confidence: 'medium',
      parameters: [
        p('currency', 'string', 'rec', 'USD', 'Currency ISO 4217.'),
        p('value', 'number', false, '', 'Monetary value.'),
        p('items', 'array', true, '[{"item_id":"","item_name":""}]', 'Items added to wishlist.'),
      ],
      reasoning: `Text "${text}" matches wishlist keywords — detected as add_to_wishlist.`,
    };
  }

  // 9. Checkout
  if (CHECKOUT_KEYWORDS.test(combined)) {
    return {
      eventName: 'begin_checkout',
      eventType: 'RECOMMENDED',
      confidence: 'high',
      parameters: [
        p('currency', 'string', 'rec', 'USD', 'Currency ISO 4217.'),
        p('value', 'number', false, '', 'Total checkout value.'),
        p('coupon', 'string', false, '', 'Coupon code applied.'),
        p('items', 'array', true, '[{"item_id":"","item_name":""}]', 'Items in checkout.'),
      ],
      reasoning: `Text "${text}" matches checkout keywords — detected as begin_checkout.`,
    };
  }

  // 10. Login
  if (LOGIN_KEYWORDS.test(combined)) {
    const method = matchesSocial(text, el.className, href) || '';
    return {
      eventName: 'login',
      eventType: 'RECOMMENDED',
      confidence: 'high',
      parameters: [
        p('method', 'string', false, method, 'Method used to log in.'),
      ],
      reasoning: `Text "${text}" matches login keywords — detected as login.`,
    };
  }

  // 11. Sign up
  if (SIGNUP_KEYWORDS.test(combined)) {
    const method = matchesSocial(text, el.className, href) || '';
    return {
      eventName: 'sign_up',
      eventType: 'RECOMMENDED',
      confidence: 'high',
      parameters: [
        p('method', 'string', false, method, 'Method used to sign up.'),
      ],
      reasoning: `Text "${text}" matches signup keywords — detected as sign_up.`,
    };
  }

  // 12. Share buttons
  if (SHARE_KEYWORDS.test(combined) || el.className.toLowerCase().includes('share')) {
    const platform = matchesSocial(text, el.className, href);
    return {
      eventName: 'share',
      eventType: 'RECOMMENDED',
      confidence: platform ? 'high' : 'medium',
      parameters: [
        p('method', 'string', false, platform || '', 'Sharing destination platform.'),
        p('content_type', 'string', false, '', 'Type of content shared.'),
        p('item_id', 'string', false, '', 'ID of the item being shared.'),
      ],
      reasoning: `${platform ? `${platform} share button` : 'Share button'} detected — detected as share.`,
    };
  }

  // 13. Outbound link
  if (href && el.tagName === 'A') {
    const linkDomain = getDomain(href);
    const isOutbound = linkDomain && linkDomain !== el.pageDomain;
    return {
      eventName: 'click',
      eventType: 'ENHANCED_MEASUREMENT',
      confidence: 'high',
      parameters: [
        p('link_classes', 'string', false, el.className, 'CSS classes of the clicked element.'),
        p('link_domain', 'string', false, linkDomain, 'Domain of the link destination.'),
        p('link_id', 'string', false, el.id, 'ID of the clicked element.'),
        p('link_text', 'string', false, text, 'Visible text of the link.'),
        p('link_url', 'string', false, href, 'Full URL of the link.'),
        p('outbound', 'boolean', false, String(!!isOutbound), 'Whether link goes to an external domain.'),
      ],
      reasoning: `<a> link to ${isOutbound ? 'external' : 'internal'} domain "${linkDomain}" — detected as click.`,
    };
  }

  // 14. Link inside ancestors (clicked span/img inside <a>)
  const ancestorLink = findAncestor(el, 'a');
  if (ancestorLink?.href) {
    const linkDomain = getDomain(ancestorLink.href);
    const isOutbound = linkDomain && linkDomain !== el.pageDomain;
    const ext = getFileExtension(ancestorLink.href);
    if (ext && FILE_EXTENSIONS.has(ext)) {
      return {
        eventName: 'file_download',
        eventType: 'ENHANCED_MEASUREMENT',
        confidence: 'high',
        parameters: [
          p('file_extension', 'string', false, ext, 'Extension of the downloaded file.'),
          p('file_name', 'string', false, getFileName(ancestorLink.href), 'Name of the downloaded file.'),
          p('link_text', 'string', false, text, 'Visible text of the download link.'),
          p('link_url', 'string', false, ancestorLink.href, 'Full URL of the file.'),
        ],
        reasoning: `Inside a link to .${ext} file — detected as file_download.`,
      };
    }
    return {
      eventName: 'click',
      eventType: 'ENHANCED_MEASUREMENT',
      confidence: 'high',
      parameters: [
        p('link_classes', 'string', false, ancestorLink.className, 'CSS classes of the link.'),
        p('link_domain', 'string', false, linkDomain, 'Domain of the link destination.'),
        p('link_id', 'string', false, ancestorLink.id, 'ID of the link element.'),
        p('link_text', 'string', false, text, 'Visible text of the link.'),
        p('link_url', 'string', false, ancestorLink.href, 'Full URL of the link.'),
        p('outbound', 'boolean', false, String(!!isOutbound), 'Whether link goes to an external domain.'),
      ],
      reasoning: `Element inside an <a> tag → ${isOutbound ? 'outbound' : 'internal'} link click.`,
    };
  }

  // 15. Generic button fallback
  if (el.tagName === 'BUTTON' || el.role === 'button' || el.tagName === 'INPUT') {
    return {
      eventName: 'select_content',
      eventType: 'RECOMMENDED',
      confidence: 'low',
      parameters: [
        p('content_type', 'string', false, 'button', 'Type of content selected.'),
        p('item_id', 'string', false, el.id || el.dataset['id'] || '', 'ID of selected item.'),
      ],
      reasoning: `Generic <${el.tagName.toLowerCase()}> with text "${text}" — fallback to select_content.`,
    };
  }

  // 16. Generic element fallback
  return {
    eventName: 'select_content',
    eventType: 'RECOMMENDED',
    confidence: 'low',
    parameters: [
      p('content_type', 'string', false, el.tagName.toLowerCase(), 'Type of content selected.'),
      p('item_id', 'string', false, el.id || '', 'ID of selected item.'),
    ],
    reasoning: `Clicked <${el.tagName.toLowerCase()}> — no specific GA4 event matched, fallback to select_content.`,
  };
}

// ─── DOM → ElementInfo Collector (runs in content script) ───────

// className can be an SVGAnimatedString on SVG elements — always coerce to string
function safeClassName(el: Element): string {
  return el.getAttribute('class') || '';
}

export function collectElementInfo(target: HTMLElement, pageUrl: string): ElementInfo {
  // Walk up to find the meaningful element (link, button, form, video)
  const meaningful = findMeaningfulElement(target);
  const el = meaningful || target;

  // Collect ancestor chain
  const ancestors: AncestorInfo[] = [];
  let node: HTMLElement | null = el.parentElement;
  while (node && node !== document.body && ancestors.length < 10) {
    ancestors.push({
      tagName: node.tagName,
      id: node.id || '',
      className: safeClassName(node),
      href: (node as HTMLAnchorElement).href || undefined,
      action: (node as HTMLFormElement).action || undefined,
      role: node.getAttribute('role') || undefined,
    });
    node = node.parentElement;
  }

  // Find parent form if any
  const form = el.closest('form') as HTMLFormElement | null;

  // Video info
  const video = (el.tagName === 'VIDEO' ? el : el.closest('video')) as HTMLVideoElement | null;

  // Dataset — guard against elements without dataset (SVG, etc.)
  const dataset: Record<string, string> = {};
  if (el.dataset) {
    for (const key of Object.keys(el.dataset)) {
      dataset[key] = el.dataset[key]!;
    }
  }

  return {
    tagName: el.tagName || '',
    id: el.id || '',
    className: safeClassName(el),
    textContent: (el.textContent || '').trim().substring(0, 200),
    href: (el as HTMLAnchorElement).href || undefined,
    src: (el as HTMLImageElement).src || (el as HTMLIFrameElement).src || undefined,
    type: (el as HTMLInputElement).type || undefined,
    role: el.getAttribute('role') || undefined,
    ariaLabel: el.getAttribute('aria-label') || undefined,
    formId: form?.id || undefined,
    formAction: form?.action || undefined,
    formName: form?.getAttribute('name') || form?.getAttribute('aria-label') || undefined,
    videoSrc: video?.src || video?.currentSrc || undefined,
    videoDuration: video?.duration || undefined,
    dataset,
    ancestors,
    pageUrl,
    pageDomain: getDomain(pageUrl),
  };
}

function findMeaningfulElement(target: HTMLElement): HTMLElement | null {
  let el: HTMLElement | null = target;
  const meaningfulTags = new Set(['A', 'BUTTON', 'INPUT', 'SELECT', 'TEXTAREA', 'VIDEO', 'FORM', 'IFRAME']);

  // First check if target itself is meaningful
  if (meaningfulTags.has(el.tagName)) return el;

  // Walk up max 5 levels
  for (let i = 0; i < 5; i++) {
    el = el.parentElement;
    if (!el || el === document.body) break;
    if (meaningfulTags.has(el.tagName)) return el;
    if (el.getAttribute('role') === 'button') return el;
    if (el.getAttribute('role') === 'link') return el;
  }

  return null;
}
