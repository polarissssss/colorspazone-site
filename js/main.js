(function () {
  'use strict';

  /* 상단 메뉴: 첫 화면을 벗어나면 배경을 채움 */
  var header = document.querySelector('.site-header');
  var hero = document.querySelector('.hero');
  var menuBtn = document.querySelector('.menu-btn');
  var nav = document.getElementById('site-nav');
  var pastHero = false;

  function paintHeader() {
    header.classList.toggle('is-solid', pastHero || nav.classList.contains('is-open'));
  }

  function setMenu(open) {
    nav.classList.toggle('is-open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.textContent = open ? '닫기' : '메뉴';
    paintHeader();
  }

  menuBtn.addEventListener('click', function () {
    setMenu(!nav.classList.contains('is-open'));
  });
  nav.addEventListener('click', function (e) {
    if (e.target.closest('a')) setMenu(false);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && nav.classList.contains('is-open')) {
      setMenu(false);
      menuBtn.focus();
    }
  });
  document.addEventListener('click', function (e) {
    if (nav.classList.contains('is-open') && !e.target.closest('.site-header')) setMenu(false);
  });

  var revealed = document.querySelectorAll('.rise, .unveil');

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      pastHero = !entries[0].isIntersecting;
      paintHeader();
    }, { rootMargin: '-84px 0px 0px 0px' }).observe(hero);

    /* 지금 보고 있는 섹션을 메뉴에 표시 */
    var links = nav.querySelectorAll('a');
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        links.forEach(function (link) {
          if (link.hash !== '#' + entry.target.id) return;
          if (entry.isIntersecting) link.setAttribute('aria-current', 'true');
          else link.removeAttribute('aria-current');
        });
      });
    }, { rootMargin: '-45% 0px -54% 0px' });
    links.forEach(function (link) {
      spy.observe(document.querySelector(link.hash));
    });

    /* 스크롤 등장: 한 번만 */
    var reveal = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting && entry.boundingClientRect.top > 0) return;
        entry.target.classList.add('is-in');
        reveal.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    revealed.forEach(function (el) { reveal.observe(el); });
  } else {
    pastHero = true;
    paintHeader();
    revealed.forEach(function (el) { el.classList.add('is-in'); });
  }

  /* 상담 신청 폼
     <form data-endpoint="">의 FormSubmit 주소로 보내면 본사 이메일로 전달됩니다.
     FormSubmit은 이메일 인증 전이거나 문제가 있을 때도 HTTP 200으로 답할 수 있으므로,
     응답의 success 값까지 확인한 뒤에만 접수 완료를 알립니다. */
  var form = document.getElementById('consult-form');
  if (!form) return;

  var status = document.getElementById('form-status');
  var submit = form.querySelector('[type="submit"]');
  var checks = {
    name: function (el) { return el.value.trim() ? '' : '성명을 입력해 주세요.'; },
    phone: function (el) {
      if (!el.value.trim()) return '연락처를 입력해 주세요.';
      return /^0\d{8,10}$/.test(el.value.replace(/[\s.-]/g, '')) ? '' : '숫자를 다시 확인해 주세요. 예: 010-1234-5678';
    },
    region: function (el) { return el.value.trim() ? '' : '희망 지역을 입력해 주세요.'; },
    career: function (el) { return el.value ? '' : '경력과 면허 유무를 선택해 주세요.'; },
    agree: function (el) { return el.checked ? '' : '개인정보 수집과 이용에 동의하셔야 신청할 수 있습니다.'; }
  };

  function check(name) {
    var el = form.elements[name];
    var message = checks[name](el);
    document.getElementById(name + '-error').textContent = message;
    if (message) el.setAttribute('aria-invalid', 'true');
    else el.removeAttribute('aria-invalid');
    return !message;
  }

  function show(lines, tel) {
    status.textContent = '';
    lines.forEach(function (line) {
      var p = document.createElement('p');
      if (tel && line.indexOf(tel) === 0) {
        var a = document.createElement('a');
        a.href = 'tel:' + tel;
        a.textContent = tel;
        p.appendChild(a);
        line = line.slice(tel.length);
      }
      p.appendChild(document.createTextNode(line));
      status.appendChild(p);
    });
  }

  Object.keys(checks).forEach(function (name) {
    form.elements[name].addEventListener(name === 'agree' || name === 'career' ? 'change' : 'input', function () {
      if (form.elements[name].hasAttribute('aria-invalid')) check(name);
    });
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    status.textContent = '';
    var bad = Object.keys(checks).filter(function (name) { return !check(name); });
    if (bad.length) {
      form.elements[bad[0]].focus();
      return;
    }

    var data = {
      _subject: '[컬러스파존] 가맹 상담 신청 - ' + form.elements.name.value.trim(),
      _template: 'table',
      _honey: form.elements._honey.value,
      '성명': form.elements.name.value.trim(),
      '연락처': form.elements.phone.value.trim(),
      '희망 지역': form.elements.region.value.trim(),
      '미용업 경력과 면허': form.elements.career.value,
      '문의 내용': form.elements.message.value.trim() || '없음',
      '개인정보 수집과 이용': form.elements.agree.value
    };

    /* 20초 동안 응답이 없으면 기다리지 않고 전화 안내로 넘어갑니다. */
    var controller = new AbortController();
    var timer = setTimeout(function () { controller.abort(); }, 20000);

    submit.disabled = true;
    submit.textContent = '보내는 중…';
    fetch(form.dataset.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(data),
      signal: controller.signal
    })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (result) {
        if (String(result.success) !== 'true') throw new Error(result.message);
        form.reset();
        show(['상담 신청이 접수되었습니다.', '남겨 주신 연락처로 연락드리겠습니다.']);
      })
      .catch(function () {
        show(['상담 신청이 접수되지 않았을 수 있습니다. 입력하신 내용은 그대로 남아 있습니다.', '010-3838-1143으로 전화해 주시면 바로 상담을 도와드리겠습니다.'], '010-3838-1143');
      })
      .then(function () {
        clearTimeout(timer);
        submit.disabled = false;
        submit.textContent = '가맹 상담 신청';
      });
  });
})();
