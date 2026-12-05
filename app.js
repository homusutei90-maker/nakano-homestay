(() => {
  'use strict';

  const copy = window.NAKANO_COPY;
  const supportedLanguages = ['en', 'th', 'ja', 'zh'];
  const params = new URLSearchParams(location.search);
  const byId = (id) => document.getElementById(id);
  const languageSelect = byId('languageSelect');
  const textElements = document.querySelectorAll('[data-t]');
  const labelledElements = document.querySelectorAll('[data-t-label]');
  const altElements = document.querySelectorAll('[data-t-alt]');
  const placeholders = document.querySelectorAll('[data-ph]');

  for (const element of textElements) {
    copy.en[element.dataset.t] ??= element.textContent.trim();
  }
  for (const element of labelledElements) {
    copy.en[element.dataset.tLabel] ??= element.getAttribute('aria-label');
  }
  for (const element of altElements) {
    copy.en[element.dataset.tAlt] ??= element.alt;
  }
  for (const element of placeholders) {
    copy.en[element.dataset.ph] ??= element.placeholder;
  }

  const form = byId('enquiryForm');
  const service = byId('service');
  const room = byId('roomPreference');
  const checkin = byId('checkin');
  const checkout = byId('checkout');
  const visitDate = byId('visitdate');
  const guests = byId('guests');
  const error = byId('formError');
  const directWhatsApp = byId('directWhatsApp');
  const whatsAppUrl = directWhatsApp.href;
  const menu = byId('mobileMenu');
  const menuToggle = byId('menuToggle');

  const attributionKeys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'];
  const attribution = readAttribution();
  let language = 'en';

  function readAttribution() {
    let stored = {};
    try {
      stored = JSON.parse(sessionStorage.getItem('nakanoAttribution') || '{}') || {};
    } catch {}

    const fromQuery = attributionKeys.some((key) => params.get(key));
    const result = {};
    for (const key of attributionKeys) {
      const value = fromQuery ? params.get(key) : stored[key];
      if (typeof value === 'string') {
        result[key] = value.replace(/[^\p{L}\p{N}_. -]/gu, '').slice(0, 80);
      }
    }
    try {
      sessionStorage.setItem('nakanoAttribution', JSON.stringify(result));
    } catch {}
    return result;
  }

  function tr(key) {
    return copy[language][key] ?? copy.en[key] ?? key;
  }

  function setLanguage(value) {
    language = supportedLanguages.includes(value) ? value : 'en';
    document.documentElement.lang = language === 'zh' ? 'zh-CN' : language;
    document.title = tr('title');
    document.querySelector('meta[name="description"]').content = tr('description');
    languageSelect.value = language;
    for (const element of textElements) {
      element.textContent = tr(element.dataset.t);
    }
    for (const element of labelledElements) {
      element.setAttribute('aria-label', tr(element.dataset.tLabel));
    }
    for (const element of altElements) {
      element.alt = tr(element.dataset.tAlt);
    }
    for (const element of placeholders) {
      element.placeholder = tr(element.dataset.ph);
    }
    clearErrors();
    try {
      localStorage.setItem('nakanoLanguage', language);
    } catch {}
  }

  function clearErrors() {
    error.textContent = '';
    checkin.setCustomValidity('');
    checkout.setCustomValidity('');
    visitDate.setCustomValidity('');
  }

  const propertyCalendar = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Bangkok',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });

  function updateDateLimits() {
    const parts = Object.fromEntries(propertyCalendar.formatToParts(new Date()).map(({ type, value }) => [type, value]));
    const today = parts.year + '-' + parts.month + '-' + parts.day;
    checkin.min = today;
    visitDate.min = today;

    const earliestCheckout = checkin.valueAsDate || new Date(today + 'T00:00:00Z');
    earliestCheckout.setUTCDate(earliestCheckout.getUTCDate() + 1);
    checkout.min = [
      String(earliestCheckout.getUTCFullYear()).padStart(4, '0'),
      String(earliestCheckout.getUTCMonth() + 1).padStart(2, '0'),
      String(earliestCheckout.getUTCDate()).padStart(2, '0'),
    ].join('-');
  }

  function setService(value) {
    if (Array.from(service.options).some((option) => option.value === value)) {
      service.value = value;
    }
    const kind = service.value;
    const isStay = kind === 'stay';
    byId('stayFields').hidden = !isStay;
    room.disabled = !isStay;
    for (const field of [checkin, checkout]) {
      field.disabled = !isStay;
      field.required = isStay;
    }

    const asksDate = !['stay', 'shop', 'other'].includes(kind);
    byId('visitFields').hidden = !asksDate;
    visitDate.disabled = !asksDate;

    const asksGuests = ['stay', 'restaurant', 'cafe', 'bar', 'evening'].includes(kind);
    byId('guestsField').hidden = !asksGuests;
    guests.disabled = !asksGuests;
    guests.required = asksGuests;
    byId('bookingNotice').hidden = !isStay;
    clearErrors();
  }

  function messageLink() {
    const lines = [
      tr('requestTitle'),
      tr('serviceQuestion') + ': ' + service.selectedOptions[0].textContent,
    ];
    if (service.value === 'stay') {
      if (room.value) {
        lines.push(tr('roomLabel') + ': ' + room.selectedOptions[0].textContent);
      }
      lines.push(tr('checkin') + ': ' + checkin.value + ' (15:00)');
      lines.push(tr('checkout') + ': ' + checkout.value + ' (12:00)');
    } else if (!visitDate.disabled && visitDate.value) {
      lines.push(tr('visitDate') + ': ' + visitDate.value);
    }
    if (!guests.disabled) {
      lines.push(tr('guests') + ': ' + guests.value);
    }
    const message = byId('message').value.trim();
    if (message) {
      lines.push(tr('message') + ': ' + message);
    }
    lines.push('Language: ' + language);

    const source = attributionKeys.filter((key) => attribution[key])
      .map((key) => key.replace('utm_', '') + '=' + attribution[key])
      .join(' / ');
    if (source) {
      lines.push(tr('sourceLabel') + ': ' + source);
    }
    return whatsAppUrl + '?text=' + encodeURIComponent(lines.join('\n'));
  }

  function closeMenu() {
    menu.classList.remove('open');
    menuToggle.setAttribute('aria-expanded', 'false');
  }

  menuToggle.addEventListener('click', () => {
    const open = menu.classList.toggle('open');
    menuToggle.setAttribute('aria-expanded', String(open));
  });
  menu.querySelectorAll('a').forEach((link) => link.addEventListener('click', closeMenu));
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && menu.classList.contains('open')) {
      closeMenu();
      menuToggle.focus();
    }
  });
  window.matchMedia('(max-width: 960px)').addEventListener('change', closeMenu);

  const photoDialog = byId('photoDialog');
  const galleryBook = byId('galleryBook');
  const tourDialog = byId('tourDialog');
  const photoGroups = {
    cabin: {
      title: 'cabinName',
      photos: [
        ['cabin-bedroom', 'photoCabinBed'],
        ['cabin-exterior-front', 'photoCabin'],
        ['cabin-veranda', 'photoVeranda'],
      ],
    },
    double: {
      title: 'doubleName',
      photos: [
        ['double-bedroom', 'photoDouble'],
        ['double-bedroom-alternate', 'photoAlternate'],
        ['double-amenities', 'photoAmenities'],
      ],
    },
    wooden: {
      title: 'woodenName',
      photos: [
        ['wooden-house', 'photoWooden'],
        ['wooden-twin', 'photoTwin'],
        ['wooden-double', 'photoWoodenDouble'],
        ['wooden-dining', 'photoWoodenDining'],
      ],
    },
    bath: {
      title: 'bathTitle',
      photos: [
        ['bathroom-tiled', 'photoTiledBath'],
        ['bathroom-concrete', 'photoConcreteBath'],
      ],
    },
  };
  const galleryImage = document.createElement('img');
  galleryImage.alt = '';
  galleryImage.decoding = 'async';
  byId('galleryFrame').append(galleryImage);
  let galleryGroup;
  let photoIndex = 0;

  function showPhoto() {
    const { title, photos } = photoGroups[galleryGroup];
    const [file, caption] = photos[photoIndex];
    galleryImage.src = 'images/property/' + file + '.webp';
    byId('galleryTitle').textContent = tr(title);
    byId('galleryCaption').textContent = tr(caption);
    byId('galleryCount').textContent = (photoIndex + 1) + ' / ' + photos.length;
    galleryBook.hidden = galleryGroup === 'bath';
    galleryBook.dataset.room = galleryGroup;
  }

  function changePhoto(delta) {
    const count = photoGroups[galleryGroup].photos.length;
    photoIndex = (photoIndex + delta + count) % count;
    showPhoto();
  }

  if (typeof photoDialog.showModal === 'function') {
    document.querySelectorAll('[data-gallery]').forEach((link) => {
      link.addEventListener('click', (event) => {
        event.preventDefault();
        galleryGroup = link.dataset.gallery;
        photoIndex = 0;
        showPhoto();
        photoDialog.showModal();
      });
    });
    byId('photoPrev').addEventListener('click', () => changePhoto(-1));
    byId('photoNext').addEventListener('click', () => changePhoto(1));
    photoDialog.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        changePhoto(event.key === 'ArrowLeft' ? -1 : 1);
      }
    });
    const tourVideo = tourDialog.querySelector('video');
    byId('tourOpen').addEventListener('click', (event) => {
      event.preventDefault();
      tourDialog.showModal();
    });
    tourDialog.addEventListener('close', () => tourVideo.pause());
  }

  document.querySelectorAll('[data-service]').forEach((link) => {
    link.addEventListener('click', () => {
      setService(link.dataset.service);
      if (link.dataset.room) {
        room.value = link.dataset.room;
      }
      if (link === galleryBook) {
        photoDialog.close();
      }
      closeMenu();
    });
  });
  service.addEventListener('change', () => setService(service.value));
  checkin.addEventListener('input', () => {
    clearErrors();
    updateDateLimits();
    if (checkin.value && (!checkout.value || checkout.validity.rangeUnderflow)) {
      checkout.value = checkout.min;
    }
  });
  checkout.addEventListener('input', clearErrors);
  visitDate.addEventListener('input', clearErrors);

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    clearErrors();
    updateDateLimits();

    const invalid = [checkin, visitDate].find((field) => !field.disabled && field.validity.rangeUnderflow);
    if (invalid) {
      error.textContent = tr('pastError');
      invalid.setCustomValidity(error.textContent);
    } else if (!checkout.disabled && checkout.validity.rangeUnderflow) {
      error.textContent = tr('dateError');
      checkout.setCustomValidity(error.textContent);
    }
    if (!form.reportValidity()) return;

    const link = messageLink();
    directWhatsApp.href = link;
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({
      event: 'enquiry_whatsapp_click',
      service: service.value,
      source: attribution.utm_source || 'direct',
      campaign: attribution.utm_campaign || '',
    });
    window.location.assign(link);
  });

  languageSelect.addEventListener('change', () => setLanguage(languageSelect.value));
  let savedLanguage;
  try {
    savedLanguage = localStorage.getItem('nakanoLanguage');
  } catch {}
  const browserLanguage = (navigator.language || 'en').toLowerCase();
  const inferred = supportedLanguages.find((value) => browserLanguage.startsWith(value)) || 'en';
  setLanguage(params.get('lang') || (supportedLanguages.includes(savedLanguage) ? savedLanguage : inferred));
  setService(params.get('service') || 'stay');
  updateDateLimits();
  byId('submitEnquiry').disabled = false;
  document.documentElement.classList.add('js-enabled');
  menuToggle.hidden = false;
})();
