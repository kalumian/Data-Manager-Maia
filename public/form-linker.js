(function () {
    'use strict';

    var pageLoadedAt = Date.now();

    document.addEventListener('DOMContentLoaded', function () {
        pageLoadedAt = Date.now();
    });

    document.addEventListener('submit', function (event) {
        var form = event.target;
        if (!(form instanceof HTMLFormElement)) {
            return;
        }

        var action = form.getAttribute('action') || '';
        if (action.indexOf('/api/submissions') === -1) {
            return;
        }

        event.preventDefault();
        submitForm(form, action);
    }, true);

    function submitForm(form, actionUrl) {
        var formData = new FormData(form);
        var data = {};

        formData.forEach(function (value, key) {
            if (!key || key.indexOf('_meta.') === 0) {
                return;
            }
            setNestedValue(data, key, value);
        });

        data._meta = collectClientMeta();

        var payload = {
            source: form.getAttribute('name') || '',
            data: data
        };

        fetch(actionUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        })
            .then(function (response) {
                if (!response.ok) {
                    throw new Error('Submission failed with status ' + response.status);
                }
                return response.json();
            })
            .then(function () {
                showToast('Submission received successfully.', 'success');
                form.reset();
            })
            .catch(function (error) {
                showToast(error.message || 'Network error while submitting the form.', 'error');
            });
    }

    function setNestedValue(target, path, value) {
        var segments = path.split('.');
        var current = target;

        for (var i = 0; i < segments.length; i++) {
            var segment = segments[i];
            if (!segment) {
                continue;
            }

            if (i === segments.length - 1) {
                current[segment] = value;
            } else {
                if (!current[segment] || typeof current[segment] !== 'object') {
                    current[segment] = {};
                }
                current = current[segment];
            }
        }
    }

    function collectClientMeta() {
        var params = new URLSearchParams(window.location.search);
        var ua = navigator.userAgent || '';
        var parsed = parseUserAgent(ua);

        return {
            timezone: getTimezone(),
            screen: screen.width + 'x' + screen.height,
            viewport: window.innerWidth + 'x' + window.innerHeight,
            os: parsed.os,
            browser: parsed.browser,
            utm_source: params.get('utm_source'),
            utm_medium: params.get('utm_medium'),
            utm_campaign: params.get('utm_campaign'),
            utm_term: params.get('utm_term'),
            utm_content: params.get('utm_content'),
            fbclid: params.get('fbclid'),
            gclid: params.get('gclid'),
            msclkid: params.get('msclkid'),
            page_title: document.title,
            page_url: window.location.href,
            time_on_page: Math.max(0, Math.round((Date.now() - pageLoadedAt) / 1000)),
            device: detectDeviceType(ua),
            language: navigator.language || null
        };
    }

    function getTimezone() {
        try {
            return Intl.DateTimeFormat().resolvedOptions().timeZone;
        } catch (error) {
            return null;
        }
    }

    function parseUserAgent(ua) {
        var os = 'Unknown';
        var browser = 'Unknown';

        if (/Windows NT 10/i.test(ua)) os = 'Windows';
        else if (/Windows NT/i.test(ua)) os = 'Windows';
        else if (/Mac OS X/i.test(ua)) os = 'macOS';
        else if (/Android/i.test(ua)) os = 'Android';
        else if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS';
        else if (/Linux/i.test(ua)) os = 'Linux';

        if (/Edg\//i.test(ua)) browser = 'Edge';
        else if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) browser = 'Chrome';
        else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = 'Safari';
        else if (/Firefox\//i.test(ua)) browser = 'Firefox';
        else if (/MSIE|Trident/i.test(ua)) browser = 'Internet Explorer';

        return { os: os, browser: browser };
    }

    function detectDeviceType(ua) {
        if (/Mobi|Android|iPhone|iPad|iPod/i.test(ua)) {
            return 'mobile';
        }

        if (window.innerWidth <= 768) {
            return 'mobile';
        }

        return 'desktop';
    }

    function showToast(message, type) {
        var existing = document.getElementById('misbar-toast');
        if (existing) {
            existing.remove();
        }

        var toast = document.createElement('div');
        toast.id = 'misbar-toast';
        toast.textContent = message;
        toast.style.position = 'fixed';
        toast.style.right = '20px';
        toast.style.bottom = '20px';
        toast.style.zIndex = '99999';
        toast.style.padding = '14px 18px';
        toast.style.borderRadius = '10px';
        toast.style.fontFamily = 'Segoe UI, Arial, sans-serif';
        toast.style.fontSize = '14px';
        toast.style.color = '#ffffff';
        toast.style.boxShadow = '0 10px 30px rgba(15, 23, 42, 0.25)';
        toast.style.background = type === 'success' ? '#059669' : '#dc2626';

        document.body.appendChild(toast);

        setTimeout(function () {
            toast.remove();
        }, 4000);
    }
})();
