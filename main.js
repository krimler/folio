import { localVoices, localPath } from './local-voices.js'
import { voices as defaults, previewText, passage } from './voices.js'
import './style.css'
import { narrate, stopNeural } from './neural'
import {
  createIcons,
  createElement,
  SquarePen,
  SlidersHorizontal,
  AudioLines,
  Mic,
  ShieldCheck,
  Upload,
  SkipBack,
  SkipForward,
  ChevronDown,
  Volume2,
  Gauge,
  LockKeyhole,
  X,
  Pause,
  Play,
} from 'lucide'
import { landscape } from './landscape'
import { command, phrases, formatNotes } from './core'

const $ = (id) => document.getElementById(id)
const dialog = document.querySelector('dialog')
const show = (message) => ($('status').textContent = message)
createIcons({
  icons: {
    SquarePen,
    SlidersHorizontal,
    AudioLines,
    Mic,
    ShieldCheck,
    Upload,
    SkipBack,
    SkipForward,
    ChevronDown,
    Volume2,
    Gauge,
    LockKeyhole,
    X,
  },
})
document.querySelector('.sky').innerHTML = landscape()
function popup(title, content, actions = {}) {
  $('heading').textContent = title
  $('body').textContent = content
  $('actions').replaceChildren()
  for (const [label, action] of Object.entries(actions)) {
    const button = document.createElement('button')
    button.textContent = label
    button.onclick = () => {
      dialog.close()
      action()
    }
    $('actions').append(button)
  }
  $('actions').lastChild?.classList.add('primary')
  dialog.showModal()
}
$('close').onclick = () => dialog.close()
$('help').onclick = () =>
  popup(
    'Voice commands',
    'Turn on Hands-free while reading. Use headphones to avoid picking up the narration. Say each command separately.\n\n' +
      phrases.join('  •  ') +
      '\n\nSay “done” after dictating a note. “Go back” moves one sentence. Section skipping uses detected headings or the next page.',
  )
$('commands').onclick = $('help').onclick
$('privacy').onclick = () =>
  popup(
    'Your privacy',
    'Files and notes stay on this device. Voice Lab narrators send short passages to a local helper on this Mac. Download notes before reloading or closing. Removing a file clears its text and leaves your original file alone.\n\nNeural narration runs locally. You can also choose an installed device voice. If local dictation is unavailable, you can choose whether to use your browser’s speech service. Folio never saves microphone recordings.',
  )

let chunks = [],
  position = 0,
  playing = false,
  utterance,
  notes = [],
  title = ''
const voices = [...defaults]
if (location.hostname === 'localhost') {
  const response = await fetch('/__narrators', { method: 'HEAD' }).catch(
    () => null,
  )
  const available = response?.headers.get('X-Folio-Voices')?.split(',') || []
  voices.push(...localVoices.filter((v) => available.includes(v.voice)))
}
const synth = window.speechSynthesis
const sample = new Audio()
function previewVoice(profile) {
  pause()
  sample.src = profile.local
    ? localPath(profile.voice)
    : './speech/' + profile.voice + '.wav'
  sample.playbackRate = Number($('speed').value)
  sample.play().catch((e) => {
    if (e.name !== 'AbortError') show('Preview unavailable.')
  })
}
let selected
const preferred = [0, 3]
function selectVoice(index) {
  selected = index
  const profile = voices[index]
  $('persona').textContent = profile?.name || 'Device voice'
  $('voiceType').textContent = profile?.local
    ? 'Voice Lab'
    : profile
      ? 'Neural narrator'
      : 'System narrator'
  document.querySelector('.orb').style.filter =
    'hue-rotate(' + index * 55 + 'deg)'
  if (profile) {
    const side = Number(profile.group === 'Women')
    preferred[side] = index
    $('gender').value = side
    $('gender').setAttribute('aria-valuetext', profile.group)
  }
  for (const button of $('voiceGroup').querySelectorAll('button'))
    button.setAttribute(
      'aria-pressed',
      String(button.textContent === profile?.group),
    )
  if (playing) play()
  else sample.pause()
}
$('gender').oninput = () => selectVoice(preferred[$('gender').value])
for (const button of $('voiceGroup').querySelectorAll('button'))
  button.onclick = () => selectVoice(preferred[button.dataset.group])
selectVoice(preferred[$('gender').value])
function deviceVoice() {
  return synth?.getVoices().find((v) => v.localService && /^en/i.test(v.lang))
}
$('voice').onclick = () => {
  popup(
    'Narrator',
    'Select a narrator or use the speaker buttons to compare voices.\n',
  )
  dialog.addEventListener('close', () => sample.pause(), { once: true })
  const lab = document.createElement('div')
  const browser = document.createElement('div')
  if (voices.length > defaults.length) {
    for (const [group, label] of [
      [lab, 'Voice Lab · On this Mac'],
      [browser, 'Browser voices'],
    ]) {
      const title = document.createElement('b')
      title.textContent = label
      title.className = 'voice-heading'
      group.append(title)
    }
  }
  $('body').append(lab, browser)
  ;[...voices, null].forEach((v, i) => {
    const btn = document.createElement('button')
    const label = v?.name || 'Device voice'
    btn.textContent = label + (i === selected ? ' ✓' : '')
    const detail = document.createElement('small')
    detail.textContent = v
      ? v.group + ' · ' + v.style
      : deviceVoice()?.name || 'Unavailable'
    btn.append(detail)
    btn.disabled = !v && !deviceVoice()
    btn.onclick = () => {
      dialog.close()
      selectVoice(i)
    }
    const row = document.createElement('div')
    row.className = 'row'
    row.append(btn)
    if (v) {
      const preview = document.createElement('button')
      preview.className = 'audition'
      preview.ariaLabel = 'Preview ' + v.name
      preview.append(createElement(Volume2))
      preview.onclick = () => previewVoice(v)
      row.append(preview)
    }
    if (v?.local) row.classList.add('lab-voice')
    ;(v?.local ? lab : browser).append(row)
  })
}
for (let rate = 0.5; rate <= 2.5; rate += 0.25)
  $('speed').add(new Option(rate + '×', rate, false, rate === 1))
$('speed').onchange = () => {
  if (playing) play()
}
function pause() {
  playing = false
  utterance = null
  sample.pause()
  stopNeural()
  if ($('status').textContent === 'Preparing neural audio…') show('')
  synth?.cancel()
  $('play').replaceChildren(createElement(Play))
  $('play').ariaLabel = 'Play'
}
function speak(text, end, reading = false, batch) {
  if (voices[selected]) {
    const token = (utterance = {})
    const current = () => utterance === token
    show('Preparing neural audio…')
    narrate({
      text,
      voice: voices[selected],
      rate: Number($('speed').value),
      current,
      next: batch && passage(chunks, batch.end)?.text,
      progress: (f) => {
        if (!current() || !batch || !Number.isFinite(f)) return
        const offset = f * text.length
        const part = batch.parts.findLast((p) => p.start <= offset)
        if (part.index !== position) move(part.index, false)
        highlight(offset - part.start)
      },
      ready: () => show(''),
      end: () => {
        if (current()) end()
      },
      fail: () => {
        if (current()) {
          pause()
          show('Neural audio unavailable. Choose Device voice in Narrator.')
        }
      },
    })
    return true
  }
  const voice = deviceVoice()
  if (!voice) {
    show('Install an English system voice or choose another narrator.')
    return false
  }
  show('')
  const u = new SpeechSynthesisUtterance(text)
  utterance = u
  u.voice = voice
  u.lang = voice.lang
  u.rate = Number($('speed').value)
  u.onboundary = (e) => {
    if (utterance === u && reading) highlight(e.charIndex)
  }
  u.onend = () => {
    if (utterance === u) end()
  }
  u.onerror = () => {
    if (utterance === u) {
      pause()
      show('Playback failed. Try another installed voice.')
    }
  }
  synth.speak(u)
  return true
}
$('preview').onclick = () => {
  if (voices[selected]) return previewVoice(voices[selected])
  pause()
  speak(previewText, pause)
}
function play() {
  pause()
  if (!chunks.length) return
  const batch = voices[selected] && passage(chunks, position)
  const next = batch?.end ?? position + 1
  playing = speak(
    batch?.text ?? chunks[position].text,
    () => {
      if (next === chunks.length) finish()
      else move(next)
    },
    true,
    batch,
  )
  if (playing) {
    $('play').replaceChildren(createElement(Pause))
    $('play').ariaLabel = 'Pause'
  }
}
function move(index, restart = true) {
  position = Math.min(chunks.length - 1, Math.max(index, 0))
  $('seek').value = position
  $('page').textContent = chunks[position].location
  highlight(0)
  if (playing && restart) play()
}
let session
function highlight(offset) {
  const paper = $('paper')
  const { runs, sheet } = chunks[position]
  const current = runs.findLast((r) => r.at <= offset) || runs[0]
  if (!current) return
  if (!sheet.classList.contains('active')) {
    paper.querySelector('.active')?.classList.remove('active')
    sheet.classList.add('active')
  }
  if (current.mark.classList.contains('current') && offset > 0) return
  paper
    .querySelectorAll('.current')
    .forEach((el) => el.classList.remove('current'))
  for (const mark of current.line) mark.classList.add('current')
  const top =
    current.mark.getBoundingClientRect().top - paper.getBoundingClientRect().top
  if (top < 24 || top > paper.clientHeight * 0.73)
    paper.scrollTop += top - paper.clientHeight * 0.32
}
$('play').onclick = () => (playing ? pause() : play())
$('back').onclick = () => move(position - 1)
$('next').onclick = () => move(position + 1)
$('seek').oninput = () => move(+$('seek').value)
function finish() {
  pause()
  if (dialog.open) dialog.close()
  if (hands)
    speak(
      'Reading finished. Would you like to remove this file from the session?',
      pause,
    )
  popup(
    'Finish reading?',
    'Remove this file from the session? Your original file and your notes will be kept.',
    {
      'Read again': () => {
        move(0)
        play()
      },
      'Keep file': pause,
      'Remove file': remove,
    },
  )
}
$('finish').onclick = finish
function remove() {
  stopMic()
  pause()
  stopNeural(true)
  mode = undefined
  chunks = []
  session?.destroy()
  session = null
  $('title').textContent = ''
  if (!notes.length) title = $('printTitle').textContent = ''
  $('reader').hidden = true
  $('home').hidden = false
  $('tools').removeAttribute('popover')
  $('notes').hidden = !notes.length
  show('')
}
async function openFile(file) {
  if ($('choose').disabled) return
  pause()
  $('choose').disabled = $('sample').disabled = true
  show('Opening file…')
  try {
    const type = file.name?.split('.').pop().toLowerCase() ?? 'pdf'
    const read =
      type === 'pdf'
        ? (await import('./pdf')).readPDF
        : (await import('./document')).readDocument
    session = await read(await file.arrayBuffer(), $('paper'), move, type)
    chunks = session.chunks
    title = file.name || 'The Journey of a Packet'
    $('title').textContent = title
    $('home').hidden = true
    $('tools').popover = 'auto'
    $('reader').hidden = $('notes').hidden = false
    $('seek').max = chunks.length - 1
    move(0)
    renderNotes()
    show('')
  } catch (e) {
    show(
      e.message.startsWith('No readable')
        ? e.message
        : 'Unable to open this file. Choose an unlocked document with readable text.',
    )
  } finally {
    $('choose').disabled = $('sample').disabled = false
  }
}
function load(file) {
  if (!file) return
  if (notes.length)
    popup(
      'Start a new session?',
      'Export your notes first. Starting over clears the previous notes.',
      {
        Cancel: () => {},
        'Clear notes and open': () => {
          notes = []
          renderNotes()
          openFile(file)
        },
      },
    )
  else openFile(file)
}
$('choose').onclick = () => $('file').click()
$('file').onchange = (e) => {
  load(e.target.files[0])
  e.target.value = ''
}
$('sample').onclick = async () => {
  try {
    load(await fetch('./sample.pdf'))
  } catch {
    show('Could not load the sample.')
  }
}
$('drop').ondragover = (e) => {
  e.preventDefault()
  $('drop').classList.add('over')
}
$('drop').ondragleave = () => $('drop').classList.remove('over')
$('drop').ondrop = (e) => {
  e.preventDefault()
  $('drop').classList.remove('over')
  load(e.dataTransfer.files[0])
}

function renderNotes() {
  $('printTitle').textContent = title
  $('entries').replaceChildren()
  $('export').disabled = !notes.length
  for (const note of notes) {
    const p = document.createElement('p')
    const b = document.createElement('b')
    b.textContent = note.location + (note.section ? ' — ' + note.section : '')
    p.append(b, note.text)
    $('entries').append(p)
  }
}
function download(ext) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob([formatNotes(title, notes, ext === 'md')], {
      type: 'text/plain;charset=utf-8',
    }),
  )
  a.download = title.replace(/\.[^.]+$/, '') + ' notes.' + ext
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
$('export').onclick = () => {
  pause()
  popup('Export notes', title, {
    Text: () => download('txt'),
    Markdown: () => download('md'),
    'Print / PDF': () => window.print(),
  })
}

const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition
let mic,
  mode,
  draft,
  hands = false
function stopMic() {
  hands = false
  $('listen').ariaPressed = 'false'
  const old = mic
  mic = null
  old?.abort()
}
async function requestMic(start) {
  if (!Recognition) {
    show('Speech recognition unavailable. Type your notes instead.')
    start(false)
    return
  }
  if (!mode) {
    try {
      if (
        (await Recognition.available({
          langs: ['en-US'],
          processLocally: true,
        })) === 'available'
      )
        mode = 'local'
    } catch {}
    if (!chunks.length || dialog.open) return
    if (!mode) {
      popup(
        'Microphone privacy',
        'On-device recognition is unavailable. Your browser may send audio to its speech service while listening. Allow this for this session?',
        {
          'Use keyboard': () => start(false),
          'Allow speech': () => {
            mode = 'browser'
            start(true)
          },
        },
      )
      return
    }
  }
  start(true)
}
function listen() {
  if (mic) return
  const r = new Recognition()
  mic = r
  r.lang = 'en-US'
  r.continuous = true
  if (mode === 'local') r.processLocally = true
  r.onresult = (e) => {
    if (mic !== r) return
    for (let i = e.resultIndex; i < e.results.length; i++) {
      if (!e.results[i].isFinal) continue
      const text = e.results[i][0].transcript.trim()
      const cmd = command(text)
      if (draft) {
        if (cmd === 'save') $('actions').lastChild.click()
        else draft.value = (draft.value + ' ' + text).trim()
      } else if (dialog.open) {
        if ($('heading').textContent === 'Finish reading?') {
          const index = ['restart', 'keep', 'remove'].indexOf(cmd)
          if (index >= 0) $('actions').children[index].click()
        }
      } else if (hands && chunks.length) {
        if (cmd === 'next') {
          const here = chunks[position]
          let to = chunks.findIndex(
            (c, j) => j > position && c.section !== here.section,
          )
          if (to < 0) to = chunks.findIndex((c) => c.page > here.page)
          if (to >= 0) move(to)
          else finish()
        } else
          ({
            pause,
            play,
            note: takeNote,
            back: () => move(position - 1),
            repeat: play,
            finish,
          })[cmd]?.()
      }
    }
  }
  r.onerror = (e) => {
    if (mic !== r || e.error === 'no-speech') return
    stopMic()
    show('Microphone unavailable. Check browser permissions or type your note.')
    if (draft) draft.placeholder = 'Microphone unavailable. Type here.'
  }
  r.onend = () => {
    if (mic === r) {
      mic = null
      if (hands || draft) listen()
    }
  }
  try {
    r.start()
  } catch {
    stopMic()
    show('Could not start the microphone.')
  }
}
$('listen').onclick = () => {
  if (hands) {
    stopMic()
    return
  }
  requestMic((ok) => {
    if (!ok || !chunks.length) return
    hands = true
    $('listen').ariaPressed = 'true'
    listen()
  })
}
function takeNote() {
  const resume = playing
  pause()
  requestMic((ok) => {
    const { location, section } = chunks[position]
    popup('Take a note', location + (section ? ' — ' + section : '') + '\n', {
      Cancel: () => {},
      'Save note': () => {
        const text = draft.value.trim().replace(/[ \t]+/g, ' ')
        if (text) {
          notes.push({ location, section, text })
          renderNotes()
        }
      },
    })
    draft = document.createElement('textarea')
    draft.placeholder = ok
      ? 'Speak or type, then say “done” or save…'
      : 'Type your note…'
    $('body').append(draft)
    draft.focus()
    if (ok) listen()
    dialog.onclose = () => {
      if (dialog.open) return
      dialog.onclose = null
      draft = null
      if (!hands) stopMic()
      if (resume) play()
    }
  })
}
$('note').onclick = takeNote
