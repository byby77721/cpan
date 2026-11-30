// Tempel URL Web App dari Apps Script di antara tanda kutip.
// Gunakan URL dasar yang berakhir dengan /exec, tanpa tambahan ?page=controller.
var API_URL = 'https://script.google.com/macros/s/AKfycbyfZ_QzyxqxlxetglJGVaDafyKM16X-eCLJmQQuy_BZ0__IoC7UOd8ga8s3GER3porz/exec';
var MAIN_PAGE_URL = 'https://private.coding-class.my.id/';

(function () {
  if (window.__meetingControllerStarted) return;
  window.__meetingControllerStarted = true;

  var linksContainer = document.getElementById('links');
  var summary = document.getElementById('summary');
  var notice = document.getElementById('notice');
  var refreshButton = document.getElementById('refresh');
  var newLinkForm = document.getElementById('new-link-form');
  var newLinkUrl = document.getElementById('new-link-url');
  var newLinkText = document.getElementById('new-link-text');
  var addLinkButton = document.getElementById('add-link-button');
  var addLinkDialog = document.getElementById('add-link-dialog');
  var dialogNotice = document.getElementById('dialog-notice');
  var openAddDialogButton = document.getElementById('open-add-dialog');
  var closeAddDialogButton = document.getElementById('close-add-dialog');
  var cancelAddLinkButton = document.getElementById('cancel-add-link');
  var copyMainPageButton = document.getElementById('copy-main-page');
  var installAppButton = document.getElementById('install-app');
  var apiBaseUrl = API_URL.trim().replace(/\/+$/, '');
  var deferredInstallPrompt = null;

  function api(action, params, onSuccess, onFailure) {
    if (apiBaseUrl === 'PASTE_URL_WEB_APP_APPS_SCRIPT_DI_SINI') {
      var configError = { message: 'Tempel URL Web App Apps Script di variabel API_URL pada baris teratas script.js.' };
      showError(configError);
      if (onFailure) onFailure(configError);
      return;
    }
    if (!/^https:\/\/script\.google\.com\/macros\/s\/[^/]+\/exec$/.test(apiBaseUrl)) {
      var urlError = { message: 'API_URL harus URL deployment yang berakhir dengan /exec. Hapus query seperti ?page=controller.' };
      showError(urlError);
      if (onFailure) onFailure(urlError);
      return;
    }

    var query = ['action=' + encodeURIComponent(action)];
    Object.keys(params || {}).forEach(function (key) {
      query.push(encodeURIComponent(key) + '=' + encodeURIComponent(params[key]));
    });
    var requestUrl = apiBaseUrl + '?' + query.join('&');

    function handleResponse(data) {
      if (data.error) {
        var apiError = { message: data.error };
        showError(apiError);
        if (onFailure) onFailure(apiError);
        return;
      }
      if (action !== 'controllerLinks' && data.success !== true) {
        var versionError = { message: 'API Apps Script belum mendukung operasi ini. Deploy versi terbaru code.gs.' };
        showError(versionError);
        if (onFailure) onFailure(versionError);
        return;
      }
      onSuccess(data);
    }

    function handleNetworkError(error) {
      var networkError = {
        message: error && error.name === 'AbortError'
          ? 'Koneksi Apps Script timeout. Periksa jaringan Android.'
          : 'Koneksi API gagal. Periksa URL Web App dan izin aksesnya.'
      };
      showError(networkError);
      if (onFailure) onFailure(networkError);
    }

    function requestJsonp() {
      return new Promise(function (resolve, reject) {
        var callbackName = 'controllerFallback_' + Date.now() + Math.floor(Math.random() * 1000);
        var request = document.createElement('script');
        var finished = false;
        var timeout = window.setTimeout(function () {
          finish();
          reject(new Error('JSONP timeout'));
        }, 15000);

        function finish() {
          if (finished) return;
          finished = true;
          window.clearTimeout(timeout);
          delete window[callbackName];
          request.remove();
        }

        window[callbackName] = function (data) {
          finish();
          resolve(data);
        };
        request.onerror = function () {
          finish();
          reject(new Error('JSONP blocked'));
        };
        request.src = requestUrl + '&callback=' + encodeURIComponent(callbackName);
        document.head.appendChild(request);
      });
    }

    if (typeof fetch === 'function' && typeof AbortController !== 'undefined') {
      var abortController = new AbortController();
      var timeout = window.setTimeout(function () { abortController.abort(); }, 20000);
      fetch(requestUrl, {
        method: 'GET',
        mode: 'cors',
        credentials: 'omit',
        cache: 'no-store',
        signal: abortController.signal
      })
        .then(function (response) {
          if (!response.ok) throw new Error('HTTP ' + response.status);
          return response.json();
        })
        .then(handleResponse)
        .catch(function () {
          return requestJsonp().then(handleResponse).catch(handleNetworkError);
        })
        .finally(function () { window.clearTimeout(timeout); });
    } else {
      requestJsonp().then(handleResponse).catch(handleNetworkError);
    }
  }

  function loadLinks() {
    notice.textContent = '';
    summary.textContent = 'Memuat data...';
    linksContainer.replaceChildren();
    api('controllerLinks', {}, renderLinks);
  }

  function updateListSummary() {
    var rows = linksContainer.querySelectorAll('.link-row');
    var activeCount = linksContainer.querySelectorAll('.link-row.active').length;
    summary.textContent = rows.length + ' link / ' + activeCount + ' aktif';
    if (!rows.length) {
      var empty = document.createElement('div');
      empty.className = 'empty';
      empty.textContent = 'Belum ada link valid. Tambahkan link mulai dari baris kedua spreadsheet.';
      linksContainer.replaceChildren(empty);
    }
  }

  function renderLinks(response) {
    var items = response.links || [];
    var controllerDataReady = items.every(function (item) {
      return Number.isInteger(Number(item.row)) && typeof item.active === 'boolean' && typeof item.onMeeting === 'boolean';
    });
    if (items.length && !controllerDataReady) {
      linksContainer.replaceChildren();
      summary.textContent = 'Endpoint controller belum diperbarui';
      notice.textContent = 'Data yang diterima hanya untuk halaman meeting. Deploy versi terbaru code.gs agar controller menerima nomor baris dan active_status.';
      return;
    }

    var activeCount = items.filter(function (item) { return item.active; }).length;
    summary.textContent = items.length + ' link / ' + activeCount + ' aktif';
    if (!items.length) {
      var empty = document.createElement('div');
      empty.className = 'empty';
      empty.textContent = 'Belum ada link valid. Tambahkan link mulai dari baris kedua spreadsheet.';
      linksContainer.appendChild(empty);
      return;
    }

    items.forEach(function (item, index) {
      var row = document.createElement('article');
      row.className = 'link-row ' + (item.active ? 'active' : 'inactive');
      if (item.onMeeting) row.classList.add('on-meeting');

      var info = document.createElement('div');
      info.className = 'link-info';
      var title = document.createElement('div');
      title.className = 'link-title';
      var name = document.createElement('span');
      name.textContent = item.buttonText || 'Link ' + (index + 1);
      var state = document.createElement('span');
      state.className = 'state';
      state.textContent = item.active ? 'Aktif' : 'Nonaktif';
      title.append(name, state);
      var url = document.createElement('div');
      url.className = 'link-url';
      url.textContent = item.url;
      info.append(title, url);

      var editUrlButton = document.createElement('button');
      editUrlButton.type = 'button';
      editUrlButton.className = 'small-button edit-url-button';
      editUrlButton.textContent = 'Edit URL';
      var urlEdit = document.createElement('div');
      urlEdit.className = 'url-edit';
      var urlInput = document.createElement('input');
      urlInput.type = 'url';
      urlInput.value = item.url;
      urlInput.setAttribute('aria-label', 'Edit URL ' + (item.buttonText || 'Link ' + (index + 1)));
      var saveUrlButton = document.createElement('button');
      saveUrlButton.type = 'button';
      saveUrlButton.className = 'small-button save-url';
      saveUrlButton.textContent = 'Simpan';
      var cancelUrlButton = document.createElement('button');
      cancelUrlButton.type = 'button';
      cancelUrlButton.className = 'small-button cancel-url';
      cancelUrlButton.textContent = 'Batal';
      editUrlButton.addEventListener('click', function () {
        urlEdit.classList.add('visible');
        editUrlButton.hidden = true;
        urlInput.focus();
      });
      cancelUrlButton.addEventListener('click', function () {
        urlInput.value = item.url;
        urlEdit.classList.remove('visible');
        editUrlButton.hidden = false;
      });
      saveUrlButton.addEventListener('click', function () {
        var changedUrl = urlInput.value.trim();
        if (!/^https?:\/\//i.test(changedUrl)) {
          notice.textContent = 'URL harus diawali http:// atau https://.';
          urlInput.focus();
          return;
        }
        saveUrlButton.disabled = true;
        notice.textContent = 'Menyimpan URL...';
        api('updateLink', { row: item.row, url: changedUrl }, function () {
          item.url = changedUrl;
          url.textContent = changedUrl;
          urlEdit.classList.remove('visible');
          editUrlButton.hidden = false;
          notice.textContent = 'URL link berhasil diperbarui.';
        }, function () { saveUrlButton.disabled = false; });
      });
      urlEdit.append(urlInput, saveUrlButton, cancelUrlButton);
      info.append(editUrlButton, urlEdit);

      var actions = document.createElement('div');
      actions.className = 'link-actions';
      var copyButton = document.createElement('button');
      copyButton.type = 'button';
      copyButton.className = 'copy-button';
      copyButton.textContent = 'Salin link';
      copyButton.setAttribute('aria-label', 'Salin URL ' + (item.buttonText || 'Link ' + (index + 1)));
      copyButton.addEventListener('click', function () {
        copyMeetingUrl(item.url).then(function () {
          notice.textContent = 'Link berhasil disalin.';
          copyButton.textContent = 'Tersalin';
          window.setTimeout(function () { copyButton.textContent = 'Salin link'; }, 1600);
        }).catch(function () {
          notice.textContent = 'Gagal menyalin link. Periksa izin clipboard browser.';
        });
      });

      var textEditor = document.createElement('label');
      textEditor.className = 'text-editor';
      textEditor.appendChild(document.createTextNode('TULISAN TOMBOL'));
      var textInput = document.createElement('input');
      textInput.type = 'text';
      textInput.maxLength = 80;
      textInput.value = item.buttonText || '';
      textInput.placeholder = 'Kosong = Link ' + (index + 1);
      textInput.setAttribute('aria-label', 'Tulisan tombol untuk ' + (item.buttonText || 'Link ' + (index + 1)));
      textEditor.appendChild(textInput);
      textInput.addEventListener('change', function () {
        var newText = textInput.value.trim();
        textInput.disabled = true;
        notice.textContent = 'Menyimpan tulisan tombol...';
        api('setButtonText', { row: item.row, value: newText }, function () {
          item.buttonText = newText;
          name.textContent = newText || 'Link ' + (index + 1);
          var linkLabel = newText || 'Link ' + (index + 1);
          textInput.setAttribute('aria-label', 'Tulisan tombol untuk ' + linkLabel);
          activeButton.setAttribute('aria-label', 'Status ' + linkLabel + ': ' + activeButton.textContent + '. Klik untuk mengubah status.');
          onMeetingCheckbox.setAttribute('aria-label', 'Tandai On meeting untuk ' + linkLabel);
          copyButton.setAttribute('aria-label', 'Salin URL ' + linkLabel);
          deleteButton.setAttribute('aria-label', 'Hapus ' + linkLabel);
          notice.textContent = 'Tulisan tombol berhasil disimpan.';
        }, function () {
          textInput.disabled = false;
        });
      });

      var activeButton = document.createElement('button');
      activeButton.type = 'button';
      activeButton.className = 'status-button ' + (item.active ? 'is-active' : 'is-inactive');
      activeButton.textContent = item.active ? 'Aktif' : 'Tidak aktif';
      activeButton.setAttribute('aria-label', 'Status ' + (item.buttonText || 'Link ' + (index + 1)) + ': ' + activeButton.textContent + '. Klik untuk mengubah status.');
      activeButton.addEventListener('click', function () {
        var newStatus = !item.active;
        activeButton.disabled = true;
        activeButton.textContent = 'Menyimpan...';
        notice.textContent = 'Menyimpan status...';
        api('setActive', { row: item.row, value: newStatus }, function () {
          item.active = newStatus;
          row.classList.toggle('active', newStatus);
          row.classList.toggle('inactive', !newStatus);
          state.textContent = newStatus ? 'Aktif' : 'Nonaktif';
          activeButton.classList.toggle('is-active', newStatus);
          activeButton.classList.toggle('is-inactive', !newStatus);
          activeButton.textContent = newStatus ? 'Aktif' : 'Tidak aktif';
          activeButton.disabled = false;
          activeButton.setAttribute('aria-label', 'Status ' + (item.buttonText || 'Link ' + (index + 1)) + ': ' + activeButton.textContent + '. Klik untuk mengubah status.');
          updateListSummary();
          notice.textContent = 'Status link berhasil disimpan.';
        }, function () {
          activeButton.disabled = false;
          activeButton.textContent = item.active ? 'Aktif' : 'Tidak aktif';
        });
      });

      var onMeetingControl = document.createElement('label');
      onMeetingControl.className = 'on-meeting-control';
      var onMeetingCheckbox = document.createElement('input');
      onMeetingCheckbox.type = 'checkbox';
      onMeetingCheckbox.checked = item.onMeeting;
      onMeetingCheckbox.setAttribute('aria-label', 'Tandai On meeting untuk ' + (item.buttonText || 'Link ' + (index + 1)));
      onMeetingCheckbox.addEventListener('change', function () {
        var nextState = onMeetingCheckbox.checked;
        onMeetingCheckbox.disabled = true;
        notice.textContent = nextState ? 'Mengaktifkan On meeting untuk link ini...' : 'Menonaktifkan On meeting untuk link ini...';
        api('setLinkOnMeeting', { row: item.row, value: nextState }, function () {
          item.onMeeting = nextState;
          row.classList.toggle('on-meeting', nextState);
          onMeetingCheckbox.disabled = false;
          notice.textContent = nextState ? 'Link ini ditandai On meeting.' : 'Status On meeting link ini dimatikan.';
        }, function () {
          onMeetingCheckbox.checked = !nextState;
          onMeetingCheckbox.disabled = false;
        });
      });
      onMeetingControl.append(onMeetingCheckbox, document.createTextNode(' On meeting'));
      var deleteButton = document.createElement('button');
      deleteButton.type = 'button';
      deleteButton.className = 'delete-link';
      deleteButton.textContent = 'Hapus';
      deleteButton.setAttribute('aria-label', 'Hapus ' + (item.buttonText || 'Link ' + (index + 1)));
      deleteButton.addEventListener('click', function () {
        if (!window.confirm('Hapus link ini dari spreadsheet? Tindakan ini tidak dapat dibatalkan.')) return;
        deleteButton.disabled = true;
        notice.textContent = 'Menghapus link...';
        api('deleteLink', { row: item.row }, function () {
          row.remove();
          updateListSummary();
          notice.textContent = 'Link berhasil dihapus.';
        }, function () { deleteButton.disabled = false; });
      });
      actions.append(copyButton, activeButton, onMeetingControl, deleteButton);
      row.append(info, textEditor, actions);
      linksContainer.appendChild(row);
    });
  }

  function copyMeetingUrl(url) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(url);
    }
    return new Promise(function (resolve, reject) {
      var input = document.createElement('textarea');
      input.value = url;
      input.setAttribute('readonly', '');
      input.style.position = 'fixed';
      input.style.opacity = '0';
      document.body.appendChild(input);
      input.select();
      var copied = document.execCommand('copy');
      input.remove();
      if (copied) resolve();
      else reject(new Error('Clipboard copy failed'));
    });
  }

  function showError(error) {
    summary.textContent = 'Gagal memuat';
    notice.textContent = error && error.message ? error.message : 'Terjadi kesalahan saat menghubungi spreadsheet.';
  }

  refreshButton.addEventListener('click', loadLinks);
  copyMainPageButton.addEventListener('click', function () {
    copyMeetingUrl(MAIN_PAGE_URL).then(function () {
      copyMainPageButton.textContent = 'Copied';
      notice.textContent = 'Link halaman utama berhasil disalin.';
      window.setTimeout(function () { copyMainPageButton.textContent = 'Copy Main Page'; }, 1800);
    }).catch(function () {
      notice.textContent = 'Gagal menyalin link. Periksa izin clipboard browser.';
    });
  });
  window.addEventListener('beforeinstallprompt', function (event) {
    event.preventDefault();
    deferredInstallPrompt = event;
    installAppButton.hidden = false;
  });
  installAppButton.addEventListener('click', function () {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    deferredInstallPrompt.userChoice.then(function (choice) {
      if (choice.outcome === 'accepted') installAppButton.hidden = true;
      deferredInstallPrompt = null;
    });
  });
  openAddDialogButton.addEventListener('click', function () {
    dialogNotice.textContent = '';
    addLinkDialog.showModal();
    newLinkUrl.focus();
  });
  closeAddDialogButton.addEventListener('click', function () { addLinkDialog.close(); });
  cancelAddLinkButton.addEventListener('click', function () { addLinkDialog.close(); });
  addLinkDialog.addEventListener('cancel', function (event) {
    // Dialog hanya ditutup melalui tombol X atau Batal.
    event.preventDefault();
  });
  newLinkForm.addEventListener('submit', function (event) {
    event.preventDefault();
    var url = newLinkUrl.value.trim();
    var buttonText = newLinkText.value.trim();
    if (!/^https?:\/\//i.test(url)) {
      dialogNotice.textContent = 'URL harus diawali http:// atau https://.';
      newLinkUrl.focus();
      return;
    }
    addLinkButton.disabled = true;
    addLinkButton.textContent = 'Menambahkan...';
    dialogNotice.textContent = 'Menyimpan link...';
    api('addLink', { url: url, buttonText: buttonText }, function () {
      newLinkForm.reset();
      addLinkButton.disabled = false;
      addLinkButton.textContent = 'Simpan link';
      loadLinks();
      dialogNotice.textContent = 'Link berhasil disimpan dan berstatus tidak aktif. Tutup dengan X atau Batal.';
    }, function () {
      addLinkButton.disabled = false;
      addLinkButton.textContent = 'Simpan link';
      dialogNotice.textContent = notice.textContent;
    });
  });
  if ('serviceWorker' in navigator && window.location.protocol === 'https:' &&
      !/^(script\.google\.com|.*\.googleusercontent\.com)$/.test(window.location.hostname)) {
    navigator.serviceWorker.register('./sw.js').catch(function () {
      // Controller tetap dapat digunakan jika host belum mengaktifkan service worker.
    });
  }
  loadLinks();
}());
