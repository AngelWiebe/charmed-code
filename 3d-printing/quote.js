const form = document.querySelector('#quote form')
const file = form.querySelector('#attachment')
const remove = form.querySelector('#remove')
const send = form.querySelector('.button')
const status = form.querySelector('[role=status]')
const endpoint = import.meta.env.VITE_PRINT_UPLOAD_URL
const sitekey = import.meta.env.VITE_PRINT_SITE_KEY
const local = import.meta.env.DEV && endpoint === 'http://127.0.0.1:8787/upload'
let widget
let uploadedKey

if (endpoint && (local || (sitekey && endpoint.startsWith('https://')))) {
  file.disabled = false
  if (local) form.querySelector('#file-help').append(' · Local files only. Quotes with files won’t be sent.')
  form.querySelector('#upload').hidden = false
}

function verify() {
  if (!file.files.length || uploadedKey || widget !== undefined) return
  widget = window.turnstile.render('#verification', {
    sitekey, action: 'print_upload', theme: 'dark', size: 'flexible',
    'response-field': false,
  })
}

function prepareVerification() {
  if (local) return
  if (window.turnstile) return verify()
  if (document.querySelector('#turnstile-script')) return
  const script = document.createElement('script')
  script.id = 'turnstile-script'
  script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
  script.onload = verify
  script.onerror = () => {
    script.remove()
    status.textContent = 'Verification couldn’t load. Try again or remove the file and include a link.'
  }
  document.head.append(script)
}

function updateAttachment() {
  uploadedKey = undefined
  status.textContent = ''
  if (widget !== undefined) window.turnstile.remove(widget)
  widget = undefined
  const selected = file.files[0]
  remove.hidden = !selected
  file.setCustomValidity('')
  if (selected && !file.accept.split(',').some(ext => selected.name.toLowerCase().endsWith(ext))) {
    file.setCustomValidity('Choose one of the listed file types or share a link instead.')
  } else if (selected?.size > 25_000_000) {
    file.setCustomValidity('Choose a file up to 25 MB or share a link instead.')
  }
  if (!file.validity.valid) status.textContent = file.validationMessage
  else if (selected) prepareVerification()
}

file.addEventListener('change', updateAttachment)

async function uploadAttachment(selected, token) {
  const headers = { 'X-File-Type': selected.name.split('.').pop().toLowerCase() }
  if (!local) headers['X-Turnstile-Token'] = token
  const upload = await fetch(endpoint, {
    method: 'POST', headers, body: selected, signal: AbortSignal.timeout(120_000),
  })
  if (!upload.ok) throw new Error('Upload failed')
  const { key } = await upload.json()
  if (!/^quotes\/[a-f0-9-]{36}\.[a-z0-9]+$/.test(key)) throw new Error('Missing file reference')
  return key
}

remove.addEventListener('click', () => {
  file.value = ''
  updateAttachment()
  file.focus()
})

form.addEventListener('submit', async event => {
  event.preventDefault()
  if (send.hasAttribute('aria-disabled')) return
  const selected = file.files[0]
  const body = new FormData(form)
  body.delete('cf-turnstile-response')
  // A retry after a Formspree failure reuses the existing private file.
  const needsUpload = selected && !uploadedKey
  const token = needsUpload && !local && widget !== undefined && window.turnstile.getResponse(widget)
  if (needsUpload && !local && !token) {
    status.textContent = 'Please complete the file security check or remove the file to continue.'
    prepareVerification()
    return
  }

  // Keep the submit button in the keyboard order during the request.
  send.setAttribute('aria-disabled', 'true')
  if (form.contains(document.activeElement)) send.focus()
  const fields = [...form.elements].filter(field => field !== send && !field.disabled)
  for (const field of fields) field.disabled = true
  try {
    if (needsUpload) {
      status.textContent = 'Uploading your file…'
      uploadedKey = await uploadAttachment(selected, token)
    }
    if (local && uploadedKey) {
      status.textContent = "Local preview only. File stored on this computer. No quote was sent."
      return
    }
    if (uploadedKey) body.set('Print file reference', uploadedKey)
    status.textContent = 'Sending your request…'
    const response = await fetch(form.action, {
      method: 'POST', body, headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(35_000),
    })
    if (!response.ok) throw new Error('Submission failed')
    form.reset()
    updateAttachment()
    status.textContent = 'Request sent. Thank you for sharing your project!'
  } catch {
    if (selected && !uploadedKey) {
      if (widget !== undefined) window.turnstile.reset(widget)
      status.textContent = 'File upload failed. Your quote wasn’t sent. Retry or remove the file and share a link.'
    } else {
      status.textContent = 'We couldn’t confirm delivery. Your details are still here. Please retry or email us.'
    }
  } finally {
    for (const field of fields) field.disabled = false
    send.removeAttribute('aria-disabled')
  }
})

const privacy = document.querySelector('#privacy')
document.querySelector('a[href="#privacy"]').addEventListener('click', event => {
  event.preventDefault()
  privacy.showModal()
  privacy.scrollTop = 0
})
privacy.querySelector('button').addEventListener('click', () => privacy.close())
