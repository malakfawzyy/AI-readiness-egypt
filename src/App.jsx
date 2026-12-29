import { useEffect, useMemo, useRef, useState } from 'react'
import { geoMercator, geoPath } from 'd3-geo'
import './App.css'
import './home-hero.css'
import { individualQuestions } from './data/individualQuestions'

// The deployed Edge Function validates answers and recalculates scores server-side.
// Turnstile must be configured for the hostname used by the website.
const SUBMISSIONS_ENABLED = true
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
const TURNSTILE_SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY

const dimensions = [
  { name: 'AI Literacy', ids: [12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26] },
  { name: 'AI Attitude', ids: [27, 28, 29, 30] },
  { name: 'Trust in AI', ids: [31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42] },
  { name: 'Perceived Ease of Use', ids: [43, 44, 45, 46, 47, 48] },
  { name: 'Willingness to Adopt AI', ids: [49, 50, 51] },
]

function readinessLabel(score) {
  if (score < 25) return 'Very Low Readiness'
  if (score < 50) return 'Low Readiness'
  if (score < 75) return 'Moderate Readiness'
  return 'High Readiness'
}

function readinessColor(score) {
  if (score < 25) return '#dc2626'
  if (score < 50) return '#f97316'
  if (score < 75) return '#eab308'
  return '#16a34a'
}

function calculateScores(answers) {
  const scores = dimensions.map(({ name, ids }) => {
    const items = ids.map((id) => individualQuestions.find((q) => q.id === id))
    if (items.some((q) => !q || answers[q.id] === undefined)) return { name, score: null }
    let score
    if (name === 'AI Literacy') {
      const correct = items.filter((q) => answers[q.id] === q.correctAnswer).length
      score = (correct / items.length) * 100
    } else {
      const total = items.reduce((sum, q) => {
        const value = Number(answers[q.id])
        return sum + (q.reverseScored ? 8 - value : value)
      }, 0)
      score = ((total / items.length - 1) / 6) * 100
    }
    return { name, score }
  })
  const valid = scores.every(({ score }) => score !== null)
  return { scores, overall: valid ? scores.reduce((sum, item) => sum + item.score, 0) / scores.length : null }
}

const improvementAdvice = {
  'AI Literacy': [
    ['Learn the foundations', 'Complete an introductory lesson on how AI works, its strengths, and its limitations.', 'تعلم الأساسيات', 'أكمل درسًا تمهيديًا عن كيفية عمل الذكاء الاصطناعي وقدراته وحدوده.'],
    ['Check AI-generated facts', 'Verify three AI-generated claims using independent reliable sources.', 'تحقق من المعلومات', 'تحقق من ثلاث معلومات أنشأها الذكاء الاصطناعي باستخدام مصادر مستقلة موثوقة.'],
    ['Learn responsible use', 'Review AI bias, privacy, and human oversight before using AI for important decisions.', 'تعلم الاستخدام المسؤول', 'راجع التحيز والخصوصية والرقابة البشرية قبل استخدام الذكاء الاصطناعي في القرارات المهمة.'],
  ],
  'AI Attitude': [
    ['Try a low-risk task', 'Use an AI assistant to brainstorm ideas for a topic you already know.', 'جرب مهمة بسيطة', 'استخدم مساعدًا ذكيًا لتوليد أفكار حول موضوع تعرفه جيدًا.'],
    ['Explore balanced examples', 'Compare one useful AI application with one limitation or risk.', 'استكشف أمثلة متوازنة', 'قارن بين تطبيق مفيد للذكاء الاصطناعي وأحد حدوده أو مخاطره.'],
    ['Reflect on the experience', 'Write down what AI helped with and what still required your judgment.', 'قيّم التجربة', 'دوّن ما ساعدك فيه الذكاء الاصطناعي وما تطلب حكمك الشخصي.'],
  ],
  'Trust in AI': [
    ['Understand limitations', 'Learn about hallucinations, bias, data privacy, and when AI can be unreliable.', 'افهم الحدود', 'تعرف على الهلوسة والتحيز وخصوصية البيانات والحالات التي قد لا تكون فيها النتائج موثوقة.'],
    ['Practice verification', 'Check AI answers against trustworthy sources instead of accepting them automatically.', 'تدرب على التحقق', 'قارن إجابات الذكاء الاصطناعي بمصادر موثوقة بدلًا من قبولها تلقائيًا.'],
    ['Build calibrated trust', 'Start with low-risk tasks and keep human review for important decisions.', 'كوّن ثقة متوازنة', 'ابدأ بمهام منخفضة المخاطر واحتفظ بالمراجعة البشرية للقرارات المهمة.'],
  ],
  'Perceived Ease of Use': [
    ['Practice simple prompts', 'Give an AI assistant a clear goal, context, and desired output format.', 'تدرب على كتابة الطلبات', 'حدد الهدف والسياق وشكل المخرجات المطلوب عند استخدام مساعد ذكي.'],
    ['Improve one prompt', 'Ask the same question twice, improving your instructions the second time.', 'حسّن أحد الطلبات', 'اطرح السؤال نفسه مرتين مع تحسين التعليمات في المرة الثانية.'],
    ['Build a routine', 'Use one AI tool for a small recurring task each week.', 'كوّن عادة استخدام', 'استخدم أداة ذكاء اصطناعي في مهمة بسيطة متكررة كل أسبوع.'],
  ],
  'Willingness to Adopt AI': [
    ['Identify a useful goal', 'Choose one repetitive task that AI could help you complete.', 'حدد هدفًا مفيدًا', 'اختر مهمة متكررة يمكن أن يساعدك الذكاء الاصطناعي في إنجازها.'],
    ['Run a small trial', 'Try an AI tool for that task and compare the result with your usual approach.', 'نفّذ تجربة صغيرة', 'جرّب أداة ذكاء اصطناعي في هذه المهمة وقارن النتائج بطريقتك المعتادة.'],
    ['Set a realistic habit', 'Schedule one short practice session per week and review its usefulness.', 'ضع عادة واقعية', 'خصص جلسة تدريب قصيرة أسبوعيًا وقيّم فائدتها.'],
  ],
}

const toolTasks = [
  { id: 'writing', en: 'Writing and Word documents', ar: 'الكتابة ومستندات وورد', tools: [['ChatGPT', 'https://chatgpt.com'], ['Claude', 'https://claude.ai'], ['Microsoft Copilot', 'https://copilot.microsoft.com']] },
  { id: 'research', en: 'Research and studying', ar: 'البحث والدراسة', tools: [['NotebookLM', 'https://notebooklm.google.com'], ['Perplexity', 'https://www.perplexity.ai']] },
  { id: 'images', en: 'Creating images', ar: 'إنشاء الصور', tools: [['Adobe Firefly', 'https://firefly.adobe.com'], ['Canva', 'https://www.canva.com']] },
  { id: 'presentations', en: 'Presentations and designs', ar: 'العروض التقديمية والتصميم', tools: [['Canva', 'https://www.canva.com'], ['Microsoft Copilot', 'https://copilot.microsoft.com']] },
  { id: 'coding', en: 'Coding', ar: 'البرمجة', tools: [['GitHub Copilot', 'https://github.com/features/copilot'], ['ChatGPT', 'https://chatgpt.com']] },
  { id: 'translation', en: 'Translation and language', ar: 'الترجمة واللغات', tools: [['DeepL', 'https://www.deepl.com'], ['ChatGPT', 'https://chatgpt.com']] },
  { id: 'data', en: 'Data analysis', ar: 'تحليل البيانات', tools: [['ChatGPT', 'https://chatgpt.com'], ['Microsoft Copilot', 'https://copilot.microsoft.com']] },
]


// Governorate boundaries are fetched from the ArcGIS public GeoJSON layer.
// The text selector below remains usable if the map service is unavailable.
const GOVERNORATES = [
  ['Cairo','القاهرة'],['Giza','الجيزة'],['Alexandria','الإسكندرية'],['Dakahlia','الدقهلية'],
  ['Red Sea','البحر الأحمر'],['Beheira','البحيرة'],['Fayoum','الفيوم'],['Gharbia','الغربية'],
  ['Ismailia','الإسماعيلية'],['Monufia','المنوفية'],['Minya','المنيا'],['Qalyubia','القليوبية'],
  ['New Valley','الوادي الجديد'],['Suez','السويس'],['Aswan','أسوان'],['Asyut','أسيوط'],
  ['Beni Suef','بني سويف'],['Port Said','بورسعيد'],['Damietta','دمياط'],['Sharqia','الشرقية'],
  ['South Sinai','جنوب سيناء'],['Kafr El Sheikh','كفر الشيخ'],['Matrouh','مطروح'],
  ['Luxor','الأقصر'],['Qena','قنا'],['North Sinai','شمال سيناء'],['Sohag','سوهاج']
]
const GOV_ALIASES = {
  'al qahirah':'Cairo','cairo':'Cairo','al jizah':'Giza','giza':'Giza','gizeh':'Giza',
  'alexandria':'Alexandria','al iskandariyah':'Alexandria',
  'ad daqahliyah':'Dakahlia','dakahlia':'Dakahlia','red sea':'Red Sea','al bahr al ahmar':'Red Sea',
  'al buhayrah':'Beheira','beheira':'Beheira','faiyum':'Fayoum','fayoum':'Fayoum',
  'al gharbiyah':'Gharbia','gharbia':'Gharbia','al ismailiyah':'Ismailia','al ismailia':'Ismailia','al isma iliyah':'Ismailia','al isma ili yah':'Ismailia','ismailia':'Ismailia','isma ilia':'Ismailia','isma ili ya':'Ismailia','ismailiya':'Ismailia','ismailiyah':'Ismailia','ismailia governorate':'Ismailia',
  'al minufiyah':'Monufia','monufia':'Monufia','menoufia':'Monufia',
  'al minya':'Minya','minya':'Minya','menia':'Minya',
  'al qalyubiyah':'Qalyubia','qalyubia':'Qalyubia','qaliubiya':'Qalyubia','kalyoubia':'Qalyubia',
  'al wadi al jadid':'New Valley','new valley':'New Valley','as suways':'Suez','suez':'Suez',
  'aswan':'Aswan','asyut':'Asyut','assiut':'Asyut','assiout':'Asyut',
  'bani suwayf':'Beni Suef','beni suef':'Beni Suef','bur said':'Port Said','bur sa id':'Port Said','bur sa id governorate':'Port Said','bur saeed':'Port Said','bur sa id':'Port Said','port said':'Port Said','port sa id':'Port Said','port said governorate':'Port Said','portsaid':'Port Said',
  'dumyat':'Damietta','damietta':'Damietta','ash sharqiyah':'Sharqia','sharqia':'Sharqia','sharkia':'Sharqia',
  'janub sina':'South Sinai','south sinai':'South Sinai','kafr ash shaykh':'Kafr El Sheikh',
  'kafr el sheikh':'Kafr El Sheikh','matruh':'Matrouh','matrouh':'Matrouh',
  'al uqsur':'Luxor','luxor':'Luxor','qina':'Qena','qena':'Qena',
  'shamal sina':'North Sinai','north sinai':'North Sinai','suhaj':'Sohag','al qahirah governorate':'Cairo','cairo governorate':'Cairo','behera':'Beheira','assuit':'Asyut','assiyut':'Asyut','kafr el shikh':'Kafr El Sheikh','kafr el shaykh':'Kafr El Sheikh','kafr ash shaykh':'Kafr El Sheikh','sharkiya':'Sharqia','sharqiya':'Sharqia','suhag':'Sohag','menoufiya':'Monufia','al fayyum':'Fayoum','al fayoum':'Fayoum','al qalyubia':'Qalyubia','al qalubiyah':'Qalyubia','beni suief':'Beni Suef','luxor city':'Luxor','sohag':'Sohag','suhag':'Sohag'
}
function canonicalGovernorate(value) {
  const normalized = String(value || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z ]/g,' ').replace(/\s+/g,' ').trim()
  const base = normalized.replace(/^(al|el) /, '').replace(/ (governorate|province|muhafazah|muhafaza)$/, '').trim()
  if (/^(isma|ismail)/.test(base)) return 'Ismailia'
  if (/^(bur|port) (sa|said|saeed)/.test(base) || base === 'portsaid') return 'Port Said'
  return GOV_ALIASES[normalized] || GOV_ALIASES[base] || GOVERNORATES.find(([en]) => en.toLowerCase() === normalized || en.toLowerCase() === base)?.[0] || null
}
const MAP_URL = 'https://services1.arcgis.com/dRxtwawTOPZm6CPj/ArcGIS/rest/services/egypt_governorates/FeatureServer/0/query?where=1%3D1&outFields=NAME_1&returnGeometry=true&outSR=4326&f=geojson'
// D3 expects clockwise exterior rings for small geographic polygons.
// Many GeoJSON providers use the opposite (RFC 7946) convention. Without
// normalizing the winding, D3 may render the complement of Egypt as a rectangle.
function signedRingArea(ring) {
  let area = 0
  for (let i = 0; i < ring.length - 1; i++) {
    area += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1]
  }
  return area / 2
}
function orientPolygon(rings) {
  return rings.map((ring, index) => {
    const clockwise = signedRingArea(ring) < 0
    const wantClockwise = index === 0
    return clockwise === wantClockwise ? ring : [...ring].reverse()
  })
}
function normalizeMapFeature(feature) {
  const geometry = feature.geometry
  if (!geometry || !['Polygon', 'MultiPolygon'].includes(geometry.type)) return null
  const coordinates = geometry.type === 'Polygon'
    ? orientPolygon(geometry.coordinates)
    : geometry.coordinates.map(orientPolygon)
  return { ...feature, geometry: { ...geometry, coordinates } }
}

// OpenStreetMap raster tiles provide the Nile, Delta, roads and coastlines.
// Tiles are aligned to exactly the same Web Mercator projection as the polygons.
const OSM_ZOOM = 7
function tileToLongitude(x, z) { return x / 2 ** z * 360 - 180 }
function tileToLatitude(y, z) { return Math.atan(Math.sinh(Math.PI * (1 - 2 * y / 2 ** z))) * 180 / Math.PI }
function mapTiles(projection) {
  if (!projection) return []
  const z = OSM_ZOOM
  const tileX = lon => (lon + 180) / 360 * 2 ** z
  const tileY = lat => (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * 2 ** z
  const items = []
  // Covers Egypt and its immediate coastal surroundings.
  for (let x = Math.floor(tileX(23)); x <= Math.ceil(tileX(38)); x++) {
    for (let y = Math.floor(tileY(33)); y <= Math.ceil(tileY(20)); y++) {
      const topLeft = projection([tileToLongitude(x, z), tileToLatitude(y, z)])
      const bottomRight = projection([tileToLongitude(x + 1, z), tileToLatitude(y + 1, z)])
      if (!topLeft || !bottomRight) continue
      items.push({ key: `${z}/${x}/${y}`, url: `https://tile.openstreetmap.org/${z}/${x}/${y}.png`,
        x: topLeft[0], y: topLeft[1], width: bottomRight[0] - topLeft[0], height: bottomRight[1] - topLeft[1] })
    }
  }
  return items
}

function GovernorateMap({ language, onBack, answers, personalOverall, liveDashboard, dashboardLoading, dashboardError }) {
  const [features, setFeatures] = useState([])
  const [mapError, setMapError] = useState(false)
  const [mapNotice, setMapNotice] = useState('')
  const homeGovernorate = canonicalGovernorate(answers?.[6])
  const [selected, setSelected] = useState(() => homeGovernorate)
  const ar = language === 'ar'
  const tr = (en, arabic) => ar ? arabic : en
  useEffect(() => {
    const controller = new AbortController()
    const boundaryName = feature => {
      const props = feature.properties || {}
      const values = [props.NAME_1, props.NAME_1_EN, props.shapeName, props.shapeNameEN, props.name, props.NAME, props.admin1Name, props.NAME_EN, props.governorate, props.Governorate, props.english_name]
      for (const value of values) {
        const matched = canonicalGovernorate(value)
        if (matched) return matched
      }
      return null
    }
    const parseBoundaries = (data, sourceName) => {
      if (!Array.isArray(data?.features)) throw new Error(`${sourceName}: missing GeoJSON features`)
      const mapped = data.features
        .filter(f => f?.geometry && ['Polygon', 'MultiPolygon'].includes(f.geometry.type))
        .map(f => normalizeMapFeature({ ...f, governorateName: boundaryName(f) }))
        .filter(Boolean)
      const named = mapped.filter(f => f.governorateName)
      if (!named.length) throw new Error(`${sourceName}: no recognizable governorates`)
      return { named, unmatched: mapped.filter(f => !f.governorateName), sourceName }
    }
    async function loadBoundaries() {
      const sources = [
        {
          name: 'geoBoundaries',
          load: async () => {
            const api = await fetch('https://www.geoboundaries.org/api/current/gbOpen/EGY/ADM1/', { signal: controller.signal })
            if (!api.ok) throw new Error(`API HTTP ${api.status}`)
            const metadata = await api.json()
            const url = metadata.gjDownloadURL || metadata.simplifiedGeometryGeoJSON
            if (!url || !/^https:\/\//.test(url)) throw new Error('No GeoJSON download URL')
            const response = await fetch(url, { signal: controller.signal })
            if (!response.ok) throw new Error(`GeoJSON HTTP ${response.status}`)
            return response.json()
          }
        },
        {
          name: 'ArcGIS',
          load: async () => {
            const response = await fetch(MAP_URL, { signal: controller.signal })
            if (!response.ok) throw new Error(`HTTP ${response.status}`)
            return response.json()
          }
        }
      ]
      // Collect both datasets: one source may omit a governorate that the other has.
      const results = await Promise.all(sources.map(async source => {
        try { return { result: parseBoundaries(await source.load(), source.name) } }
        catch (error) { return { error: `${source.name}: ${error.message}` } }
      }))
      if (controller.signal.aborted) return
      const available = results.filter(item => item.result).map(item => item.result)
      if (!available.length) {
        console.error('Egypt boundary sources failed:', results.map(item => item.error))
        setMapError(true)
        setMapNotice(tr('Could not load governorate boundaries.', 'تعذر تحميل حدود المحافظات.'))
        return
      }
      // Prefer the dataset with the most distinct recognized governorates.
      // Supplement missing names from the other dataset, without drawing two
      // overlapping versions of the same governorate.
      available.sort((a, b) => new Set(b.named.map(f => f.governorateName)).size - new Set(a.named.map(f => f.governorateName)).size)
      const byName = new Map()
      for (const dataset of available) {
        for (const feature of dataset.named) {
          const name = feature.governorateName
          if (!byName.has(name)) byName.set(name, [])
          if (dataset === available[0] || !byName.get(name).length) byName.get(name).push(feature)
        }
      }
      const missing = GOVERNORATES.map(([name]) => name).filter(name => !byName.has(name))
      const merged = [...byName.values()].flat()
      setFeatures(merged)
      setMapError(false)
      if (missing.length) {
        console.warn('Governorates missing from both boundary datasets:', missing)
        setMapNotice(tr(`Boundary data incomplete: ${missing.join(', ')}.`, `بيانات الحدود غير مكتملة: ${missing.join(', ')}.`))
      } else {
        setMapNotice('')
      }
      const unmatched = available.flatMap(d => d.unmatched)
      if (unmatched.length) console.warn('Unrecognized boundary feature names:', unmatched.map(f => f.properties))
    }
    loadBoundaries()
    return () => controller.abort()
  }, [])
  // A single geographic projection preserves the country's proportions.
  // The 27 polygons are never stretched or repositioned individually.
  const mapPath = useMemo(() => {
    if (!features.length) return null
    const collection = { type: 'FeatureCollection', features }
    const projection = geoMercator().fitExtent([[45, 35], [665, 565]], collection)
    return { path: geoPath(projection), tiles: mapTiles(projection), projection }
  }, [features])

  function pick(name) {
    setSelected(name)
  }
  const record = selected ? liveDashboard?.governorate?.[selected] : null
  const n = Number(record?.n || 0)
  const score = typeof record?.overall === 'number' ? record.overall : null
  const showScore = n >= 5 && score !== null
  return (
    <section className="survey-shell" style={{ maxWidth: '1350px' }}>
      <button type="button" className="secondary-button" onClick={onBack}>{tr('← Back to Dashboard','العودة إلى لوحة المعلومات →')}</button>
      <div className="dashboard-heading" style={{ marginTop: 24 }}>
        <p className="eyebrow">{tr('EXPLORE EGYPT','استكشف مصر')}</p>
        <h2>{tr('How AI-Ready Is Your Governorate?','ما مدى جاهزية محافظتك للذكاء الاصطناعي؟')}</h2>
        <p>{tr('Your home governorate is selected automatically. Select any other governorate to explore its survey results.','يتم تحديد محافظتك تلقائيًا. يمكنك اختيار أي محافظة أخرى لاستكشاف نتائج الاستبيان الخاصة بها.')}</p>
      </div>
      <div className="survey-panel" style={{ marginTop: 22 }}>
        <div className="egypt-map-layout" style={{display:"grid",gridTemplateColumns:"minmax(0, 1.7fr) minmax(280px, 1fr)",gap:24,alignItems:"start"}}>
          <div className="egypt-map-canvas" style={{background:"#edf6fb",border:"1px solid #cbd5e1",borderRadius:18,overflow:"hidden",padding:12,minWidth:0}}>
            <svg style={{display:"block",width:"100%",height:"auto"}} viewBox="0 0 710 610" role="group" aria-label={tr('Interactive map of Egypt governorates','خريطة تفاعلية لمحافظات مصر')}>
              <rect width="710" height="610" fill="#edf6fb" />
              {mapPath?.tiles.map(tile => (
                <image key={tile.key} href={tile.url} x={tile.x} y={tile.y}
                  width={tile.width + 0.25} height={tile.height + 0.25}
                  preserveAspectRatio="none" opacity="0.92" />
              ))}
              {features.map((f, i) => {
                const name = f.governorateName
                const active = name && selected === name
                return <path key={`${name || "unknown"}-${i}`} d={mapPath ? mapPath.path(f) || '' : ''}
                  className={`egypt-governorate${active ? ' is-selected' : ''}`}
                  fill={active ? '#2563eb' : 'rgba(73, 169, 142, 0.16)'} stroke={active ? '#143caa' : '#226d75'} strokeWidth={active ? 2.8 : 1.2}
                  vectorEffect="non-scaling-stroke" fillRule="evenodd"
                  role="button" tabIndex={name ? 0 : -1}
                  aria-label={name ? tr(name, GOVERNORATES.find(([en]) => en === name)?.[1] || name) : tr('Unknown boundary','حدود غير معروفة')}
                  aria-pressed={Boolean(active)}
                  onClick={() => name && pick(name)}
                  onKeyDown={event => { if (name && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); pick(name) } }}>
                  <title>{name || f.properties?.NAME_1}</title>
                </path>
              })}
              {features.length === 0 && <text x="355" y="300" textAnchor="middle" fill="#475569" fontSize="16">{mapError ? tr('Map unavailable — select from the list','الخريطة غير متاحة — اختر من القائمة') : tr('Loading governorate boundaries…','جارٍ تحميل حدود المحافظات…')}</text>}
            </svg>
            <div style={{fontSize:11,color:'#64748b',padding:'2px 8px'}}>Map background © OpenStreetMap contributors · governorate boundaries from geoBoundaries / ArcGIS</div>
            {mapNotice && <p role="alert" style={{ color: "#9a3412", fontSize: 13, padding: "4px 8px" }}>{mapNotice}</p>}
            <div className="egypt-map-caption" style={{textAlign:"center",fontSize:13,color:"#475569",padding:8}}>{tr('Governorate boundaries · select a region','حدود المحافظات · اختر محافظة')}</div>
          </div>
          <aside className="egypt-map-details" style={{background:"#fff",border:"1px solid #dbe3ee",borderRadius:18,padding:24,minWidth:0}} aria-live="polite" dir={ar ? 'rtl' : 'ltr'}>
            <div className="egypt-map-details-label">{tr('SELECTED GOVERNORATE','المحافظة المختارة')}</div>
            <h3>{selected ? tr(selected, GOVERNORATES.find(([en]) => en === selected)?.[1] || selected) : tr('Select a governorate','اختر محافظة')}</h3>
            {selected ? <>
              <div className="egypt-map-stat"><span>{tr('Survey respondents','المشاركون في الاستبيان')}</span><strong>{liveDashboard ? n : '—'}</strong></div>
              <div className="egypt-map-stat"><span>{tr('Sample mean','متوسط العينة')}</span><strong style={{color: showScore ? readinessColor(score) : '#64748b'}}>{!liveDashboard ? '—' : showScore ? `${score.toFixed(1)}%` : tr('Not available','غير متاح')}</strong></div>
              {!liveDashboard && <p>{tr('Live data unavailable.','البيانات المباشرة غير متاحة.')}</p>}
              {liveDashboard && n === 0 && <p>{tr('No responses recorded for this governorate.','لم تُسجل استجابات لهذه المحافظة.')}</p>}
              {liveDashboard && n > 0 && n < 5 && <p>{tr('Fewer than five responses: average hidden to avoid misleading comparisons.','أقل من خمس استجابات: تم إخفاء المتوسط لتجنب المقارنات المضللة.')}</p>}
              {typeof personalOverall === 'number' && <div className="egypt-map-stat"><span>{tr('Your readiness','جاهزيتك')}</span><strong>{personalOverall.toFixed(1)}%</strong></div>}
              {showScore && typeof personalOverall === 'number' && <div className="egypt-map-stat"><span>{tr('Difference','الفرق')}</span><strong>{personalOverall - score >= 0 ? '+' : ''}{(personalOverall - score).toFixed(1)} {tr('points','نقطة')}</strong></div>}
              {selected === homeGovernorate && <p className="egypt-map-home">{tr('Your home governorate','محافظتك')}</p>}
            </> : <p>{tr('Choose any governorate on the map or from the list below.','اختر أي محافظة من الخريطة أو القائمة أدناه.')}</p>}
          </aside>
        </div>
        {homeGovernorate && selected!==homeGovernorate && <button type="button" className="secondary-button" onClick={() => pick(homeGovernorate)} style={{marginTop:14}}>{tr('Return to my governorate','العودة إلى محافظتي')}</button>}
        <p style={{ marginTop:18, marginBottom:12 }}>{tr('Select a governorate on the map, or use these buttons:','اختر محافظة من الخريطة أو استخدم الأزرار التالية:')}</p>
        <div style={{ display:'flex', flexWrap:'wrap', gap:8 }}>
          {GOVERNORATES.map(([en,arabic]) => <button type="button" key={en} onClick={() => pick(en)} aria-pressed={selected===en} style={{ border:selected===en?'2px solid #2563eb':'1px solid #cbd5e1', background:selected===en?'#dbeafe':'#fff', color:'#1e293b', borderRadius:20, padding:'8px 12px', cursor:'pointer' }}>{tr(en,arabic)}{en===homeGovernorate?' ✓':''}</button>)}
        </div>
        {dashboardLoading && <p className="survey-notice" role="status">{tr('Refreshing live governorate counts…','جارٍ تحديث أعداد المشاركين في المحافظات…')}</p>}
        {dashboardError && <p className="survey-error" role="alert">{tr('Could not refresh live map data. Reopen the map to retry.','تعذر تحديث بيانات الخريطة. أعد فتح الخريطة للمحاولة مرة أخرى.')}</p>}
        <p className="survey-notice" style={{ marginTop:18 }}>{tr('Governorate counts update from successfully submitted surveys. Averages are hidden for groups with fewer than 5 respondents. This research sample is not nationally representative.','تُحدّث أعداد المشاركين في المحافظات من الاستبيانات المرسلة بنجاح. تُخفى المتوسطات للفئات التي تضم أقل من ٥ مشاركين. هذه العينة البحثية ليست ممثلة لسكان مصر.')}</p>
      </div>
      <div className="survey-navigation"><button type="button" className="primary-button" onClick={onBack}>{tr('← Back to Dashboard','العودة إلى لوحة المعلومات →')}</button></div>
    </section>
  )
}

const ASSESSMENT_SECTIONS = [
  { start: 12, end: 26, en: 'AI Literacy', ar: 'المعرفة بالذكاء الاصطناعي', detailEn: 'Questions about AI concepts, capabilities, and limitations.', detailAr: 'أسئلة عن مفاهيم الذكاء الاصطناعي وقدراته وحدوده.' },
  { start: 27, end: 30, en: 'AI Attitude', ar: 'الاتجاهات نحو الذكاء الاصطناعي', detailEn: 'Questions about your views and feelings toward AI.', detailAr: 'أسئلة عن آرائك ومشاعرك تجاه الذكاء الاصطناعي.' },
  { start: 31, end: 42, en: 'Trust in AI', ar: 'الثقة في الذكاء الاصطناعي', detailEn: 'Questions about how much you trust AI and its outputs.', detailAr: 'أسئلة عن مدى ثقتك في الذكاء الاصطناعي ومخرجاته.' },
  { start: 43, end: 48, en: 'Perceived Ease of Use', ar: 'سهولة الاستخدام المتصورة', detailEn: 'Questions about how easy you find AI tools to use.', detailAr: 'أسئلة عن مدى سهولة استخدام أدوات الذكاء الاصطناعي من وجهة نظرك.' },
  { start: 49, end: 51, en: 'Willingness to Adopt AI', ar: 'الاستعداد لتبني الذكاء الاصطناعي', detailEn: 'Questions about your intention to use AI in the future.', detailAr: 'أسئلة عن نيتك لاستخدام الذكاء الاصطناعي مستقبلًا.' },
]

function sectionForQuestion(id) {
  return ASSESSMENT_SECTIONS.findIndex((section) => id >= section.start && id <= section.end)
}

const EMPLOYMENT_OPTIONS = [
  ['Student','طالب/ة'],['Employed full-time','موظف/ة بدوام كامل'],['Employed part-time','موظف/ة بدوام جزئي'],
  ['Self-employed','أعمل لحسابي الخاص'],['Unemployed','غير موظف/ة'],['Retired','متقاعد/ة'],['Other','أخرى']
]
// Match the exact stored values from demographic Question 5.
// Keep display labels separate from the questionnaire's internal values.
const EMPLOYMENT_VALUE_TO_GROUP = {
  'student': 'Student',
  'full-time': 'Employed full-time',
  'part-time': 'Employed part-time',
  'self-employed': 'Self-employed',
  'unemployed': 'Unemployed',
  'retired': 'Retired',
  'other': 'Other',
}

function employmentAnswerFromQuestionnaire(answers) {
  const answer = answers[5]
  if (answer === undefined || answer === null) return null
  return EMPLOYMENT_VALUE_TO_GROUP[String(answer).trim().toLowerCase()] ?? null
}

function App() {
  const [page, setPage] = useState('home')
  const [liveDashboard, setLiveDashboard] = useState(null)
  const [dashboardLoading, setDashboardLoading] = useState(false)
  const [dashboardError, setDashboardError] = useState('')
  const [language, setLanguage] = useState('en')
  const [index, setIndex] = useState(0)
  const [answers, setAnswers] = useState({})
  const [message, setMessage] = useState('')
  const [selectedTasks, setSelectedTasks] = useState([])
  const [comparison, setComparison] = useState(null)
  const [employmentSelection, setEmploymentSelection] = useState(null)
  const [chartMode, setChartMode] = useState('comparison')
  const [sectionStep, setSectionStep] = useState(0)
  const [saveState, setSaveState] = useState('idle')
  const [saveError, setSaveError] = useState('')
  const submissionId = useRef(null)
  const savingNow = useRef(false)
  const turnstileContainer = useRef(null)
  const turnstileWidgetId = useRef(null)
  const [turnstileToken, setTurnstileToken] = useState('')
  const [turnstileStatus, setTurnstileStatus] = useState('loading')

  const t = (en, ar) => language === 'ar' ? ar : en
  const question = individualQuestions[index]
  const response = question ? answers[question.id] : undefined
  const hasAnswer = response !== undefined && response !== null && (!Array.isArray(response) || response.length > 0)
  const activeSectionIndex = question ? sectionForQuestion(question.id) : -1
  const activeSection = activeSectionIndex >= 0 ? ASSESSMENT_SECTIONS[activeSectionIndex] : null
  const sectionQuestionNumber = activeSection ? question.id - activeSection.start + 1 : index + 1
  const sectionQuestionTotal = activeSection ? activeSection.end - activeSection.start + 1 : individualQuestions.filter(q => sectionForQuestion(q.id) < 0).length
  const progress = (sectionQuestionNumber / sectionQuestionTotal) * 100
  // All research aggregates come from the live Supabase Edge Function.
  const sample = dashboardError ? null : liveDashboard?.overall
  const sampleAverage = typeof sample?.overall === 'number' ? sample.overall : null
  const sampleCount = dashboardError ? null : (liveDashboard?.sampleSize ?? null)

  useEffect(() => {
    if (page !== 'dashboard' && page !== 'map') return
    const controller = new AbortController()
    setLiveDashboard(null)
    async function loadDashboard() {
      setDashboardLoading(true)
      setDashboardError('')
      try {
        if (!SUPABASE_URL || !SUPABASE_KEY) throw new Error('Missing Supabase configuration')
        const response = await fetch(`${SUPABASE_URL.replace(/\/$/, '')}/functions/v1/dashboard-stats`, {
          method: 'GET',
          headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` },
          signal: controller.signal,
        })
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        const data = await response.json()
        if (!Number.isInteger(data.sampleSize) || data.sampleSize < 0 ||
            !data.overall || data.overall.n !== data.sampleSize ||
            (data.overall.overall !== null && !Number.isFinite(data.overall.overall))) {
          throw new Error('Unexpected dashboard response')
        }
        if (!controller.signal.aborted) setLiveDashboard(data)
      } catch (error) {
        if (!controller.signal.aborted) {
          console.error('Could not load live dashboard:', error)
          setDashboardError(String(error.message || error))
        }
      } finally {
        if (!controller.signal.aborted) setDashboardLoading(false)
      }
    }
    loadDashboard()
    return () => controller.abort()
  }, [page])
  const researchData = dashboardError ? null : liveDashboard
  const responseSaved = saveState === 'saved'

  // Render Cloudflare Turnstile only on the dimension results screen.
  // The token is short-lived and single-use; always reset it after an attempt.
  useEffect(() => {
    if (page !== 'dimensions' || !TURNSTILE_SITE_KEY) return
    let cancelled = false
    let pollId
    const renderWidget = () => {
      if (cancelled || !turnstileContainer.current || !window.turnstile || turnstileWidgetId.current !== null) return
      try {
        turnstileWidgetId.current = window.turnstile.render(turnstileContainer.current, {
          sitekey: TURNSTILE_SITE_KEY,
          callback: (token) => { setTurnstileToken(token); setTurnstileStatus('verified') },
          'expired-callback': () => { setTurnstileToken(''); setTurnstileStatus('expired') },
          'error-callback': () => { setTurnstileToken(''); setTurnstileStatus('error') },
          action: 'survey_submit',
        })
        setTurnstileStatus('ready')
      } catch { setTurnstileStatus('error') }
    }
    if (!document.querySelector('script[data-ai-turnstile]')) {
      const script = document.createElement('script')
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
      script.async = true
      script.defer = true
      script.dataset.aiTurnstile = 'true'
      document.head.appendChild(script)
    }
    renderWidget()
    pollId = window.setInterval(renderWidget, 250)
    return () => {
      cancelled = true
      window.clearInterval(pollId)
      if (turnstileWidgetId.current !== null && window.turnstile) {
        try { window.turnstile.remove(turnstileWidgetId.current) } catch { /* widget already removed */ }
      }
      turnstileWidgetId.current = null
      setTurnstileToken('')
    }
  }, [page])

  async function saveCompletedAssessment() {
    if (!SUBMISSIONS_ENABLED || saveState === 'saved' || savingNow.current) return
    const calculated = calculateScores(answers)
    if (answers[1] !== 'yes' || calculated.overall === null ||
        individualQuestions.some(q => answers[q.id] === undefined || answers[q.id] === null || answers[q.id] === '')) return
    if (!turnstileToken) {
      setSaveState('error')
      setSaveError(t('Complete the security verification first.', 'يرجى إكمال التحقق الأمني أولاً.'))
      return
    }
    if (!SUPABASE_URL || !SUPABASE_KEY) {
      setSaveState('error')
      setSaveError(t('Supabase configuration is missing.', 'إعدادات Supabase غير مكتملة.'))
      return
    }
    if (!submissionId.current) submissionId.current = crypto.randomUUID()
    savingNow.current = true
    setSaveState('saving')
    setSaveError('')
    try {
      const response = await fetch(`${SUPABASE_URL.replace(/\/$/, '')}/functions/v1/submit-survey`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'apikey': SUPABASE_KEY, 'Authorization': `Bearer ${SUPABASE_KEY}` },
        body: JSON.stringify({
          submission_id: submissionId.current,
          consent_given: true,
          answers,
          dimension_scores: calculated.scores,
          overall_score: calculated.overall,
          turnstile_token: turnstileToken,
        }),
      })
      const result = await response.json().catch(() => ({}))
      if (!response.ok || !result.saved) throw new Error(result.error || `HTTP ${response.status}`)
      setSaveState('saved')
    } catch (error) {
      setSaveError(String(error.message || error))
      setSaveState('error')
    } finally {
      setTurnstileToken('')
      if (turnstileWidgetId.current !== null && window.turnstile) {
        try { window.turnstile.reset(turnstileWidgetId.current) } catch { /* widget unavailable */ }
      }
      savingNow.current = false
    }
  }

  function startIndividual() {
    submissionId.current = null
    savingNow.current = false
    setSaveState('idle')
    setSaveError('')
    setTurnstileToken('')
    setSelectedTasks([])
    setAnswers({})
    setComparison(null)
    setEmploymentSelection(null)
    setEmploymentSelection(null)
    setIndex(0)
    setMessage('')
    setSectionStep(0)
    setPage('assessmentIntro')
  }

  function setAnswer(value) {
    setAnswers((previous) => ({ ...previous, [question.id]: value }))
    setMessage('')
  }

  function toggleMultiple(value) {
    const current = Array.isArray(response) ? response : []
    if (value === 'none') return setAnswer(current.includes('none') ? [] : ['none'])
    const withoutNone = current.filter((item) => item !== 'none')
    setAnswer(withoutNone.includes(value) ? withoutNone.filter((item) => item !== value) : [...withoutNone, value])
  }

  function nextQuestion() {
    if (!hasAnswer) {
      setMessage(t('Please choose an answer to continue.', 'يرجى اختيار إجابة للمتابعة.'))
      return
    }
    if (question.id === 1 && response === 'no') {
      setPage('declined')
      return
    }
    if (index === individualQuestions.length - 1) {
      setSectionStep(4)
      setPage('sectionDone')
      return
    }
    const upcoming = individualQuestions[index + 1]
    if (upcoming && sectionForQuestion(upcoming.id) !== sectionForQuestion(question.id) && sectionForQuestion(question.id) >= 0) {
      setSectionStep(sectionForQuestion(question.id))
      setPage('sectionDone')
      return
    }
    if (upcoming && sectionForQuestion(upcoming.id) === 0 && sectionForQuestion(question.id) < 0) {
      setSectionStep(0)
      setPage('sectionIntro')
      return
    }
    setIndex((current) => current + 1)
    setMessage('')
  }

  const results = ['dimensions', 'results', 'dashboard', 'map'].includes(page) ? calculateScores(answers) : null

  return (
    <div className="app" dir={language === 'ar' ? 'rtl' : 'ltr'}>
      {page !== 'home' && <header className="header">
        <div className="logo" onClick={() => setPage('home')} style={{ cursor: 'pointer' }}>✦ AI Readiness Egypt</div>
        <div className="assessment-header-actions">
          <span className="header-label">{t('National Readiness Assessment', 'تقييم الجاهزية الوطنية')}</span>
          <button className="language-button" onClick={() => setLanguage(language === 'en' ? 'ar' : 'en')}>
            {language === 'en' ? 'العربية' : 'English'}
          </button>
        </div>
      </header>}

      <main>
        {page === 'home' && (
          <section className={`new-home ${language === 'ar' ? 'new-home-ar' : ''}`} aria-label={t('AI Readiness Egypt homepage', 'الصفحة الرئيسية لجاهزية مصر للذكاء الاصطناعي')}>
            <img className="new-home-art" src="/ai-readiness-home-hero.png" alt="" aria-hidden="true" />
            <div className="new-home-language">
              <button type="button" className={language === 'en' ? 'active' : ''} onClick={() => setLanguage('en')} aria-label="English">EN</button>
              <button type="button" className={language === 'ar' ? 'active' : ''} onClick={() => setLanguage('ar')} aria-label="العربية">عربي</button>
            </div>
            <div className="new-home-ar-copy" lang="ar">
              <h1>تقييم الجاهزية للذكاء الاصطناعي</h1>
              <p>اكتشف مدى استعدادك لاستخدام الذكاء الاصطناعي والاستفادة منه في الدراسة والعمل والحياة اليومية.</p>
            </div>
            <button type="button" className="new-home-start" onClick={startIndividual}>
              <span>{t('Start Assessment', 'ابدأ التقييم')}</span><span aria-hidden="true">{language === 'ar' ? '←' : '→'}</span>
            </button>
          </section>
        )}

        {page === 'assessmentIntro' && (
          <section className="survey-shell"><div className="survey-panel" style={{ textAlign: language === 'ar' ? 'right' : 'left' }}>
            <p className="eyebrow">{t('BEFORE YOU BEGIN', 'قبل أن تبدأ')}</p>
            <h2>{t('Welcome to Your AI Readiness Assessment', 'مرحبًا بك في تقييم جاهزيتك للذكاء الاصطناعي')}</h2>
            <p>{t('First, you will answer consent and background questions. Then you will complete five assessment sections:', 'ستجيب أولًا عن أسئلة الموافقة والمعلومات الأساسية، ثم ستكمل خمسة أقسام للتقييم:')}</p>
            <div style={{ display: 'grid', gap: 10, margin: '20px 0' }}>
              {ASSESSMENT_SECTIONS.map((section, i) => <div key={section.start} style={{ padding: '12px 16px', border: '1px solid #dbe3ee', borderRadius: 12, background: '#f8fafc' }}><strong>{t('Section', 'القسم')} {i + 1}: {t(section.en, section.ar)}</strong></div>)}
            </div>
            <p>{t('Answer every question before pressing Next. At the end of each section, you will see a completion message and can continue to the next section. You may go back to review answers. Your answers remain available in this tab. To access your personalized recommendations and research dashboard, you must submit your completed responses successfully. Participation is voluntary; you can stop instead.', 'أجب عن كل سؤال قبل الضغط على «التالي». في نهاية كل قسم ستظهر رسالة إكمال، ويمكنك بعدها الانتقال إلى القسم التالي. يمكنك الرجوع لمراجعة إجاباتك. تبقى إجاباتك متاحة في علامة التبويب هذه. للوصول إلى التوصيات الشخصية ولوحة معلومات البحث، يجب إرسال إجاباتك المكتملة وحفظها بنجاح. المشاركة طوعية ويمكنك التوقف بدلًا من ذلك.')}</p>
            <p className="survey-notice">{t('Participation is voluntary and anonymous. This assessment is for adults aged 18 or older. You can stop at any time.', 'المشاركة طوعية ومجهولة الهوية. هذا التقييم مخصص لمن تبلغ أعمارهم 18 عامًا فأكثر. يمكنك التوقف في أي وقت.')}</p>
            <div className="survey-navigation"><button type="button" className="secondary-button" onClick={() => setPage('home')}>{t('← Back', 'رجوع →')}</button><button type="button" className="primary-button" onClick={() => setPage('questions')}>{t('Begin Assessment →', 'ابدأ التقييم ←')}</button></div>
          </div></section>
        )}

        {page === 'sectionIntro' && (
          <section className="survey-shell"><div className="survey-panel">
            <p className="eyebrow">{t('ASSESSMENT SECTION', 'قسم التقييم')} {sectionStep + 1} / 5</p>
            <h2>{t(ASSESSMENT_SECTIONS[sectionStep].en, ASSESSMENT_SECTIONS[sectionStep].ar)}</h2>
            <p>{t(ASSESSMENT_SECTIONS[sectionStep].detailEn, ASSESSMENT_SECTIONS[sectionStep].detailAr)}</p>
            <p className="survey-notice">{t(`This section has ${ASSESSMENT_SECTIONS[sectionStep].end - ASSESSMENT_SECTIONS[sectionStep].start + 1} questions. Answer each question before continuing.`, `يحتوي هذا القسم على ${ASSESSMENT_SECTIONS[sectionStep].end - ASSESSMENT_SECTIONS[sectionStep].start + 1} سؤالًا. أجب عن كل سؤال قبل المتابعة.`)}</p>
            <div className="survey-navigation"><button type="button" className="secondary-button" onClick={() => { const previous = individualQuestions.findIndex(q => q.id === ASSESSMENT_SECTIONS[sectionStep].start) - 1; setIndex(Math.max(0, previous)); setPage('questions') }}>{t('← Review Previous', 'مراجعة السابق →')}</button><button type="button" className="primary-button" onClick={() => { setIndex(individualQuestions.findIndex(q => q.id === ASSESSMENT_SECTIONS[sectionStep].start)); setPage('questions') }}>{t('Start Section →', 'ابدأ القسم ←')}</button></div>
          </div></section>
        )}

        {page === 'sectionDone' && (
          <section className="survey-shell"><div className="survey-panel" style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 48, marginBottom: 8 }}>✓</div>
            <p className="eyebrow">{t('SECTION COMPLETE', 'اكتمل القسم')}</p>
            <h2>{t('Well done!', 'أحسنت!')}</h2>
            <p>{t(`You have completed Section ${sectionStep + 1}: ${ASSESSMENT_SECTIONS[sectionStep].en}.`, `لقد أكملت القسم ${sectionStep + 1}: ${ASSESSMENT_SECTIONS[sectionStep].ar}.`)}</p>
            <p>{sectionStep < 4 ? t('Your answers are kept while you continue. You are ready for the next section.', 'ستبقى إجاباتك محفوظة أثناء متابعة التقييم. أنت الآن جاهز للقسم التالي.') : t('You have finished all five sections. Your results are ready to view.', 'لقد أنهيت الأقسام الخمسة جميعها. يمكنك الآن عرض نتائجك.')}</p>
            <div className="survey-navigation"><button type="button" className="secondary-button" onClick={() => { setIndex(individualQuestions.findIndex(q => q.id === ASSESSMENT_SECTIONS[sectionStep].end)); setPage('questions') }}>{t('← Review Section', 'مراجعة القسم →')}</button><button type="button" className="primary-button" onClick={() => { if (sectionStep === 4) { setPage('assessmentComplete') } else { setSectionStep(sectionStep + 1); setPage('sectionIntro') } }}>{sectionStep === 4 ? t('Continue →', 'متابعة ←') : t('Continue to Next Section →', 'المتابعة إلى القسم التالي ←')}</button></div>
          </div></section>
        )}

        {page === 'assessmentComplete' && (
          <section className="survey-shell"><div className="survey-panel" style={{ textAlign: 'center', paddingTop: 42, paddingBottom: 42 }}>
            <div style={{ fontSize: 56, marginBottom: 12, color: '#16a34a' }} aria-hidden="true">✓</div>
            <p className="eyebrow">{t('ASSESSMENT COMPLETE', 'اكتمل التقييم')}</p>
            <h2>{t('You have completed the assessment!', 'لقد أكملت التقييم بنجاح!')}</h2>
            <p>{t('You have answered all 51 questions across the five AI readiness sections.', 'لقد أجبت عن جميع الأسئلة الـ٥١ في الأقسام الخمسة للجاهزية للذكاء الاصطناعي.')}</p>
            <p className="survey-notice">{t('Next, review your readiness scores and securely submit your responses to access your recommendations and the research dashboard.', 'بعد ذلك، راجع نتائج جاهزيتك وأرسل إجاباتك بأمان للوصول إلى التوصيات ولوحة معلومات البحث.')}</p>
            <div className="survey-navigation" style={{ justifyContent: 'center' }}>
              <button type="button" className="secondary-button" onClick={() => { setSectionStep(4); setPage('sectionDone') }}>{t('← Back', 'رجوع →')}</button>
              <button type="button" className="primary-button" onClick={() => setPage('dimensions')}>{t('Next →', 'التالي ←')}</button>
            </div>
          </div></section>
        )}

        {page === 'questions' && question && (
          <section className="survey-shell">
            <div className="survey-topline">
              <span className="question-section-title">{activeSection ? `${t('Section', 'القسم')} ${activeSectionIndex + 1} / 5 — ${t(activeSection.en, activeSection.ar)}` : t('Consent & Background', 'الموافقة والمعلومات الأساسية')}</span>
              <span>{t('Question', 'السؤال')} {sectionQuestionNumber} / {sectionQuestionTotal}</span>
            </div>
            <div className="survey-progress" role="progressbar" aria-valuenow={sectionQuestionNumber} aria-valuemin="0" aria-valuemax={sectionQuestionTotal}>
              <div style={{ width: `${progress}%` }} />
            </div>
            <div className="survey-panel">
              {question.id === 1 && (
                <p className="survey-notice">{t('Participation is voluntary and anonymous. This survey is intended for adults aged 18 or older. You may stop at any time.', 'المشاركة طوعية ومجهولة الهوية. هذا الاستبيان مخصص للبالغين من عمر 18 عامًا فأكثر. يمكنك التوقف في أي وقت.')}</p>
              )}
              <h2>{question.question?.[language] || question.question?.en}</h2>
              {(question.type === 'single' || question.type === 'multiple') && (
                <div className="survey-options">
                  {(question.options || []).map((option) => {
                    const checked = question.type === 'multiple' ? (Array.isArray(response) && response.includes(option.value)) : response === option.value
                    return (
                      <label className={`survey-option ${checked ? 'selected' : ''}`} key={option.value}>
                        <input type={question.type === 'multiple' ? 'checkbox' : 'radio'} name={`question-${question.id}`} checked={checked} onChange={() => question.type === 'multiple' ? toggleMultiple(option.value) : setAnswer(option.value)} />
                        <span>{option[language] || option.en}</span>
                      </label>
                    )
                  })}
                </div>
              )}
              {question.type === 'truefalse' && (
                <div className="survey-options">
                  {[{ value: true, en: 'True', ar: 'صح' }, { value: false, en: 'False', ar: 'خطأ' }].map((option) => (
                    <label className={`survey-option ${response === option.value ? 'selected' : ''}`} key={String(option.value)}>
                      <input type="radio" name={`question-${question.id}`} checked={response === option.value} onChange={() => setAnswer(option.value)} />
                      <span>{option[language]}</span>
                    </label>
                  ))}
                </div>
              )}
              {question.type === 'scale' && (
                <div>
                  <div className="scale-choices">
                    {[1, 2, 3, 4, 5, 6, 7].map((number) => (
                      <button key={number} type="button" className={`scale-choice ${Number(response) === number ? 'selected' : ''}`} onClick={() => setAnswer(number)} aria-pressed={Number(response) === number}>{number}</button>
                    ))}
                  </div>
                  <div className="scale-labels"><span>{question.scaleLabels?.[language]?.[0] || 'Not at all'}</span><span>{question.scaleLabels?.[language]?.[1] || 'Extremely'}</span></div>
                </div>
              )}
              {message && <p className="survey-error" role="alert">{message}</p>}
              <div className="survey-navigation">
                <button type="button" className="secondary-button" onClick={() => index === 0 ? setPage('assessmentIntro') : (setIndex(index - 1), setMessage(''))}>{t('← Back', '→ رجوع')}</button>
                <button type="button" className="primary-button" onClick={nextQuestion}>{index === individualQuestions.length - 1 ? t('Finish Section →', 'إنهاء القسم ←') : t('Next →', 'التالي ←')}</button>
              </div>
            </div>
          </section>
        )}

        {page === 'declined' && (
          <section className="survey-shell survey-panel">
            <h2>{t('Thank you for your time', 'شكرًا لوقتك')}</h2>
            <p>{t('You did not consent to participate, so the questionnaire has ended. No answers have been submitted.', 'لم توافق على المشاركة، لذا انتهى الاستبيان. لم يتم إرسال أي إجابات.')}</p>
            <button className="primary-button" onClick={() => setPage('home')}>{t('Return Home', 'العودة للرئيسية')}</button>
          </section>
        )}

        {page === 'dimensions' && results && (
          <section className="survey-shell">
            <div className="survey-panel">
              <p className="eyebrow">{t('INDIVIDUAL AI READINESS', 'جاهزية الأفراد للذكاء الاصطناعي')}</p>
              <h2>{t('Your Dimension Scores', 'نتائج أبعاد الجاهزية')}</h2>
              <p className="result-intro">{t('Your results across the five dimensions of AI readiness.', 'نتائجك عبر الأبعاد الخمسة للجاهزية للذكاء الاصطناعي.')}</p>
              <div className="readiness-legend">
                {[{ label: t('Very Low', 'منخفض جدًا'), color: '#dc2626' }, { label: t('Low', 'منخفض'), color: '#f97316' }, { label: t('Moderate', 'متوسط'), color: '#eab308' }, { label: t('High', 'مرتفع'), color: '#16a34a' }].map((item) => (
                  <span key={item.color} className="legend-item"><span className="legend-dot" style={{ backgroundColor: item.color }} />{item.label}</span>
                ))}
              </div>
              <div className="result-dimensions">
                {results.scores.map(({ name, score }) => (
                  <div className="result-dimension" key={name}>
                    <div className="result-dimension-heading">
                      <strong>{name === 'AI Attitude' ? t('AI Attitudes', 'الاتجاهات نحو الذكاء الاصطناعي') : name === 'AI Literacy' ? t('AI Literacy', 'المعرفة بالذكاء الاصطناعي') : name === 'Trust in AI' ? t('Trust in AI', 'الثقة في الذكاء الاصطناعي') : name === 'Perceived Ease of Use' ? t('Perceived Ease of Use', 'سهولة الاستخدام المتصورة') : t('Willingness to Adopt AI', 'الاستعداد لتبني الذكاء الاصطناعي')}</strong>
                      <strong>{score === null ? '—' : `${score.toFixed(1)}%`}</strong>
                    </div>
                    <div className="survey-progress dimension-progress" role="progressbar" aria-label={name} aria-valuenow={score ?? 0} aria-valuemin="0" aria-valuemax="100">
                      <div style={{ width: `${score ?? 0}%`, backgroundColor: score === null ? '#94a3b8' : readinessColor(score) }} />
                    </div>
                    <p className="dimension-level" style={{ color: score === null ? '#64748b' : readinessColor(score) }}>
                      {score === null ? t('Score unavailable', 'النتيجة غير متاحة') : language === 'ar' ? (score < 25 ? 'جاهزية منخفضة جدًا' : score < 50 ? 'جاهزية منخفضة' : score < 75 ? 'جاهزية متوسطة' : 'جاهزية مرتفعة') : readinessLabel(score)}
                    </p>
                  </div>
                ))}
              </div>
              {results.overall !== null && (
                <div className="overall-summary">
                  <h3>{t('Overall AI Readiness Result', 'نتيجة الجاهزية الإجمالية للذكاء الاصطناعي')}</h3>
                  <div className="overall-score" style={{ color: readinessColor(results.overall) }}>{results.overall.toFixed(1)}%</div>
                  <div className="survey-progress dimension-progress" role="progressbar" aria-label={t('Overall readiness', 'الجاهزية الإجمالية')} aria-valuenow={results.overall} aria-valuemin="0" aria-valuemax="100">
                    <div style={{ width: `${results.overall}%`, backgroundColor: readinessColor(results.overall) }} />
                  </div>
                  <p className="dimension-level" style={{ color: readinessColor(results.overall) }}>{language === 'ar' ? (results.overall < 25 ? 'جاهزية منخفضة جدًا' : results.overall < 50 ? 'جاهزية منخفضة' : results.overall < 75 ? 'جاهزية متوسطة' : 'جاهزية مرتفعة') : readinessLabel(results.overall)}</p>
                </div>
              )}
              <p className="survey-notice">{t('These classifications and equal dimension weights are provisional and require research validation. Peer benchmarks will be shown separately in the dashboard.', 'هذه التصنيفات والأوزان المتساوية للأبعاد أولية وتحتاج إلى تحقق بحثي. ستظهر مقارنات المشاركين في لوحة المعلومات لاحقًا.')}</p>
              <div style={{ marginTop: 18, marginBottom: 14 }}>
                <p style={{ fontWeight: 600, marginBottom: 10 }}>{t('Security verification required to submit', 'التحقق الأمني مطلوب لإرسال الإجابات')}</p>
                <div ref={turnstileContainer} />
                {!TURNSTILE_SITE_KEY && <p className="survey-notice">{t('Cloudflare site key is not configured.', 'لم يتم إعداد مفتاح موقع Cloudflare.')}</p>}
                {turnstileStatus === 'verified' && <p className="survey-notice">{t('Verification completed. Click Submit Assessment to save your response.', 'اكتمل التحقق. اضغط على إرسال التقييم لحفظ إجابتك.')}</p>}
                <p className="survey-notice">{t('Complete the security check, then submit your answers. Verification alone does not save them.', 'أكمل التحقق الأمني ثم أرسل إجاباتك. التحقق وحده لا يحفظها.')}</p>
              </div>
              <p className="survey-notice" role="status">
                {t('Submit your completed questionnaire to save it securely before viewing recommendations and the dashboard.', 'أرسل الاستبيان المكتمل لحفظه بأمان قبل عرض التوصيات ولوحة المعلومات.')}
              </p>
              <div className="survey-navigation">
                <button type="button" className="secondary-button" onClick={() => { setIndex(individualQuestions.length - 1); setPage('questions') }}>{t('Review Answers', 'مراجعة الإجابات')}</button>
                {!responseSaved ? (
                  <button type="button" className="primary-button" onClick={saveCompletedAssessment} disabled={!SUBMISSIONS_ENABLED || saveState === 'saving'}>
                    {saveState === 'saving' ? t('Saving…', 'جارٍ الحفظ…') : t('Submit Assessment', 'إرسال التقييم')}
                  </button>
                ) : (
                  <button type="button" className="primary-button" onClick={() => setPage('results')}>
                    {t('Saved ✓ — Continue →', 'تم الحفظ ✓ — متابعة ←')}
                  </button>
                )}
              </div>
              {saveState === 'error' && <p className="survey-error" role="alert">{saveError}</p>}
            </div>
          </section>
        )}

        {page === 'results' && results && (
          <section className="survey-shell">
            <div className="survey-panel">
              <p className="eyebrow">{t('YOUR PERSONALIZED RESULTS', 'نتائجك الشخصية')}</p>
              <h2>{t('Overall Profile & Recommendations', 'النتيجة العامة والتوصيات')}</h2>
              {results.overall !== null ? (
                <>
                  <div className="result-score" style={{ color: readinessColor(results.overall) }}>{results.overall.toFixed(1)}%</div>
                  <h3 style={{ color: readinessColor(results.overall) }}>{t(readinessLabel(results.overall), results.overall < 25 ? 'جاهزية منخفضة جدًا' : results.overall < 50 ? 'جاهزية منخفضة' : results.overall < 75 ? 'جاهزية متوسطة' : 'جاهزية مرتفعة')}</h3>
                  <p className="survey-notice">{t('This overall score is an equally weighted prototype summary. Its interpretation bands are provisional, not a validated national benchmark.', 'هذه النتيجة العامة ملخص تجريبي بأوزان متساوية. حدود التصنيف أولية وليست معيارًا وطنيًا معتمدًا.')}</p>
                  <h3>{t('Ways to improve your lowest-scoring dimensions', 'طرق لتحسين الأبعاد الأقل في نتيجتك')}</h3>
                  <p>{t('Each dimension tied for your lowest score receives its own three recommendations. A lower trust score does not mean you should trust AI blindly.', 'يحصل كل بُعد متعادل في أدنى نتيجة على ثلاث توصيات خاصة به. انخفاض درجة الثقة لا يعني أنه ينبغي عليك الثقة العمياء بالذكاء الاصطناعي.')}</p>
                  {(() => {
                    const validScores = results.scores.filter(d => Number.isFinite(d.score))
                    if (!validScores.length) return null
                    const lowestScore = Math.min(...validScores.map(d => d.score))
                    const weakestDimensions = validScores.filter(d => Math.abs(d.score - lowestScore) < 0.000001)
                    const dimensionArabic = {
                      'AI Literacy': 'المعرفة بالذكاء الاصطناعي',
                      'AI Attitude': 'الاتجاهات نحو الذكاء الاصطناعي',
                      'Trust in AI': 'الثقة في الذكاء الاصطناعي',
                      'Perceived Ease of Use': 'سهولة الاستخدام المتصورة',
                      'Willingness to Adopt AI': 'الاستعداد لتبني الذكاء الاصطناعي'
                    }
                    return (
                      <>
                        {weakestDimensions.length > 1 && (
                          <p className="survey-notice">{t(
                            `${weakestDimensions.length} dimensions share your lowest score (${lowestScore.toFixed(1)}%). Here are three recommendations for each.`,
                            `هناك ${weakestDimensions.length} أبعاد متعادلة في أدنى نتيجة (${lowestScore.toFixed(1)}%). إليك ثلاث توصيات لكل بُعد.`
                          )}</p>
                        )}
                        {weakestDimensions.map(dimension => (
                          <div key={dimension.name} style={{ marginBottom: 26 }}>
                            <p className="recommendation-focus">
                              <strong>{t('Focus area:', 'مجال التركيز:')}</strong>{' '}
                              {t(dimension.name, dimensionArabic[dimension.name] || dimension.name)} — {dimension.score.toFixed(1)}%
                            </p>
                            <div className="recommendation-list">
                              {(improvementAdvice[dimension.name] || []).map((item, i) => (
                                <article className="recommendation-card" key={i}>
                                  <span className="recommendation-number">{i + 1}</span>
                                  <div><h4>{t(item[0], item[2])}</h4><p>{t(item[1], item[3])}</p></div>
                                </article>
                              ))}
                            </div>
                          </div>
                        ))}
                      </>
                    )
                  })()}
                  <hr className="results-divider" />
                  <h3>{t('What would you like to use AI for?', 'فيم ترغب في استخدام الذكاء الاصطناعي؟')}</h3>
                  <p>{t('Optional: choose tasks to see possible tools. Your choices do not affect your readiness score.', 'اختياري: اختر المهام لعرض أدوات محتملة. اختياراتك لا تؤثر على درجة الجاهزية.')}</p>
                  <div className="task-grid">
                    {toolTasks.map(task => (
                      <label className="task-option" key={task.id}>
                        <input type="checkbox" checked={selectedTasks.includes(task.id)} onChange={() => setSelectedTasks(previous => previous.includes(task.id) ? previous.filter(id => id !== task.id) : [...previous, task.id])} />
                        <span>{t(task.en, task.ar)}</span>
                      </label>
                    ))}
                  </div>
                  {selectedTasks.length > 0 && (
                    <div className="tool-suggestions">
                      <h3>{t('Suggested tools for your tasks', 'أدوات مقترحة لمهامك')}</h3>
                      {toolTasks.filter(task => selectedTasks.includes(task.id)).map(task => (
                        <div className="tool-group" key={task.id}>
                          <strong>{t(task.en, task.ar)}</strong>
                          <div className="tool-links">{task.tools.map(([name, url]) => <a key={name} href={url} target="_blank" rel="noopener noreferrer">{name} ↗</a>)}</div>
                        </div>
                      ))}
                      <p className="survey-notice">{t('These are illustrative task-based suggestions, not independently tested product rankings or endorsements. Check pricing, privacy, Arabic support, and suitability before use.', 'هذه اقتراحات توضيحية حسب المهمة وليست ترتيبًا مثبتًا أو تأييدًا للمنتجات. تحقق من الأسعار والخصوصية ودعم العربية والملاءمة قبل الاستخدام.')}</p>
                    </div>
                  )}
                </>
              ) : <p>{t('Some scoring answers are missing. Please review the questionnaire.', 'بعض إجابات التقييم مفقودة. يرجى مراجعة الاستبيان.')}</p>}
              <div className="survey-navigation">
                <button type="button" className="secondary-button" onClick={() => setPage('dimensions')}>{t('← Dimension Scores', 'نتائج الأبعاد →')}</button>
                <button type="button" className="primary-button" onClick={() => setPage('dashboard')}>{t('Explore Your Dashboard →', 'استكشف لوحة المعلومات ←')}</button>
              </div>
            </div>
          </section>
        )}

        {page === 'map' && <GovernorateMap language={language} answers={answers} personalOverall={results.overall} liveDashboard={researchData} dashboardLoading={dashboardLoading} dashboardError={dashboardError} onBack={() => setPage(Object.keys(answers).length ? 'dashboard' : 'home')} />}

        {page === 'dashboard' && results && (
          <section className="survey-shell ai-dashboard">
            <div className="dashboard-heading">
              <p className="eyebrow">{t('YOUR INTERACTIVE DASHBOARD', 'لوحة معلوماتك التفاعلية')}</p>
              <h2>{t('Explore Your AI Readiness', 'استكشف جاهزيتك للذكاء الاصطناعي')}</h2>
              <p>{t('Explore your results and compare them with our research sample.', 'استكشف نتائجك وقارنها بعينة المشاركين في البحث.')}</p>
              {dashboardLoading && <p className="survey-notice" role="status">{t('Refreshing live research totals…', 'جارٍ تحديث إجمالي بيانات البحث المباشرة…')}</p>}
              {dashboardError && <p className="survey-error" role="alert">{t('Live research totals could not be loaded. Please reopen the dashboard to retry.', 'تعذر تحميل إجمالي بيانات البحث المباشرة. أعد فتح لوحة المعلومات للمحاولة مرة أخرى.')}</p>}
              <p className="survey-notice">{t('Research statistics are calculated from successfully submitted assessments and refresh when you open the dashboard or map.', 'تُحسب إحصاءات البحث من التقييمات المرسلة بنجاح وتُحدَّث عند فتح لوحة المعلومات أو الخريطة.')}</p>
            </div>

            <button type="button" className="governorate-feature" onClick={() => setPage('map')}>
              <span className="governorate-feature-icon">🗺️</span>
              <span className="governorate-feature-copy">
                <strong>{t('How AI-Ready Is Your Governorate?', 'ما مدى جاهزية محافظتك للذكاء الاصطناعي؟')}</strong>
                <small>{t('Explore the interactive map of all 27 governorates', 'استكشف الخريطة التفاعلية لجميع المحافظات الـ٢٧')}</small>
              </span>
              <span className="governorate-feature-arrow">{language === 'ar' ? '←' : '→'}</span>
            </button>

            <div className="dashboard-stat-grid">
              <article className="dashboard-stat">
                <span>{t('Your Overall Readiness', 'جاهزيتك الإجمالية')}</span>
                <strong style={{ color: results.overall === null ? '#64748b' : readinessColor(results.overall) }}>{results.overall === null ? '—' : `${results.overall.toFixed(1)}%`}</strong>
                <small>{results.overall === null ? t('Unavailable', 'غير متاحة') : t(readinessLabel(results.overall), results.overall < 25 ? 'جاهزية منخفضة جدًا' : results.overall < 50 ? 'جاهزية منخفضة' : results.overall < 75 ? 'جاهزية متوسطة' : 'جاهزية مرتفعة')}</small>
              </article>
              <article className="dashboard-stat">
                <span>{t('Research Sample Average', 'متوسط عينة البحث')}</span>
                <strong>{sampleAverage === null ? '—' : `${sampleAverage.toFixed(1)}%`}</strong>
                <small>{sampleCount === null ? t('Live data unavailable', 'البيانات المباشرة غير متاحة') : `${sampleCount} ${t('survey respondents', 'مشاركًا في الاستبيان')}`}</small>
              </article>
              <article className="dashboard-stat">
                <span>{t('Difference from Sample', 'الفرق عن العينة')}</span>
                <strong>{results.overall === null || sampleAverage === null ? '—' : `${results.overall - sampleAverage >= 0 ? '+' : ''}${(results.overall - sampleAverage).toFixed(1)}`}</strong>
                <small>{t('percentage points', 'نقطة مئوية')}</small>
              </article>
            </div>

            <div className="survey-panel dashboard-panel">
              <div className="dashboard-section-head"><div>
                <h3>{t('Compare With People Like You', 'قارن جاهزيتك مع أشخاص يشبهونك')}</h3>
                <p>{t('Your employment category is selected automatically from your questionnaire. Explore other categories to compare all five dimensions.', 'يتم تحديد حالتك الوظيفية تلقائيًا من إجابتك في الاستبيان. يمكنك استكشاف الفئات الأخرى لمقارنة الأبعاد الخمسة.')}</p>
              </div></div>
              {(() => {
                const ownGroup = employmentAnswerFromQuestionnaire(answers)
                const selectedGroup = employmentSelection || ownGroup
                const group = researchData?.employment?.[selectedGroup]
                const enough = group && group.n >= 5 && Number.isFinite(group.overall) && Array.isArray(group.scores) && group.scores.every(Number.isFinite)
                const ownScore = results.overall
                const delta = enough && ownScore !== null ? ownScore - group.overall : null
                return <>
                  <div style={{display:'flex',flexWrap:'wrap',gap:'9px',margin:'18px 0'}}>
                    {EMPLOYMENT_OPTIONS.map(([en,ar]) => <button key={en} type="button"
                      onClick={() => setEmploymentSelection(en)}
                      aria-pressed={selectedGroup === en}
                      style={{padding:'10px 14px',borderRadius:'999px',border:selectedGroup===en?'2px solid #2563eb':'1px solid #cbd5e1',background:selectedGroup===en?'#dbeafe':'#fff',color:'#1e293b',cursor:'pointer',fontWeight:selectedGroup===en?700:500}}>
                      {t(en,ar)}{ownGroup===en?' ✓':''}
                    </button>)}
                  </div>
                  {ownGroup && selectedGroup !== ownGroup && <button type="button" className="secondary-button" onClick={() => setEmploymentSelection(null)} style={{marginBottom:14}}>{t('Return to my group','العودة إلى فئتي')}</button>}
                  {!ownGroup && <p className="survey-notice">{t('Your employment answer could not be matched automatically. Select a group above to explore.', 'تعذر تحديد فئتك الوظيفية تلقائيًا. اختر إحدى الفئات أعلاه للاستكشاف.')}</p>}
                  {selectedGroup && <>
                    <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(180px,1fr))',gap:12,marginBottom:20}}>
                      <div style={{padding:18,background:'#f1f5f9',borderRadius:14}}><div>{t('Your overall readiness','جاهزيتك الإجمالية')}</div><strong style={{fontSize:28}}>{ownScore===null?'—':`${ownScore.toFixed(1)}%`}</strong></div>
                      <div style={{padding:18,background:'#f1f5f9',borderRadius:14}}><div>{t('Selected group average','متوسط الفئة المختارة')}</div><strong style={{fontSize:28}}>{enough?`${group.overall.toFixed(1)}%`:'—'}</strong><small style={{display:'block'}}>{researchData ? (group?.n ?? 0) : '—'} {t('survey respondents','مشاركًا في الاستبيان')}</small></div>
                      <div style={{padding:18,background:'#f1f5f9',borderRadius:14}}><div>{t('Difference','الفرق')}</div><strong style={{fontSize:28}}>{delta===null?'—':`${delta>=0?'+':''}${delta.toFixed(1)}`}</strong><small style={{display:'block'}}>{t('percentage points','نقطة مئوية')}</small></div>
                    </div>
                    {enough ? <div className="dashboard-chart">
                      {results.scores.map((dimension,i)=><div className="dashboard-chart-item" key={dimension.name}>
                        <div className="dashboard-chart-title"><strong>{t(dimension.name, ({'AI Literacy':'المعرفة بالذكاء الاصطناعي','AI Attitude':'الاتجاهات نحو الذكاء الاصطناعي','Trust in AI':'الثقة في الذكاء الاصطناعي','Perceived Ease of Use':'سهولة الاستخدام المتصورة','Willingness to Adopt AI':'الاستعداد لتبني الذكاء الاصطناعي'})[dimension.name])}</strong></div>
                        <div className="dashboard-chart-title"><span>{t('Your score','نتيجتك')}</span><span>{dimension.score?.toFixed(1)}%</span></div>
                        <div className="dashboard-bar-track"><div className="dashboard-bar-fill" style={{width:`${dimension.score??0}%`,backgroundColor:readinessColor(dimension.score??0)}}/></div>
                        <div className="dashboard-chart-title dashboard-benchmark-label"><span>{t('Group average','متوسط الفئة')}</span><span>{group.scores[i].toFixed(1)}%</span></div>
                        <div className="dashboard-bar-track"><div className="dashboard-bar-fill benchmark" style={{width:`${group.scores[i]}%`}}/></div>
                      </div>)}
                    </div> : <p className="survey-notice">{t('Insufficient survey data for a meaningful group comparison. Your own results remain available above.','بيانات الاستبيان غير كافية لإجراء مقارنة ذات معنى لهذه الفئة. تظل نتائجك الشخصية متاحة أعلاه.')}</p>}
                  </>}
                  <div className="dashboard-legend"><span><i className="dashboard-legend-dot personal"/>{t('Your score','نتيجتك')}</span><span><i className="dashboard-legend-dot benchmark"/>{t('Employment group average','متوسط الفئة الوظيفية')}</span></div>
                  <p className="survey-notice">{t('Employment comparisons use live submitted responses and are not nationally representative. Groups with fewer than five respondents do not display averages.','تستخدم المقارنات الوظيفية الاستجابات المرسلة مباشرة وليست ممثلة لسكان مصر. لا تُعرض متوسطات الفئات التي تضم أقل من خمسة مشاركين.')}</p>
                </>
              })()}
            </div>

            <div className="survey-panel dashboard-panel">
              <h3>{t('Explore Age Comparisons', 'استكشف المقارنات العمرية')}</h3>
              <p>{t('Choose an age group to see its average readiness score.', 'اختر فئة عمرية لمعرفة متوسط درجة الجاهزية لديها.')}</p>
              {(() => {
                // Question 2 stores values such as "35-44"; the benchmark keys use "35–44".
                // The visitor's own age is the initial choice, until they click another group.
                const ownAge = String(answers[2] ?? '').trim().replace(/-/g, '–')
                const availableAges = ['18–24', '25–34', '35–44', '45–54', '55–60']
                const chosenAge = comparison?.startsWith('age:')
                  ? comparison.slice(4)
                  : ownAge
                const selectedAge = availableAges.includes(chosenAge) ? chosenAge : availableAges[0]
                const selectedGroup = researchData?.age?.[selectedAge]
                return <>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, margin: '20px 0' }}>
                    {availableAges.map(age => {
                      const active = age === selectedAge
                      return <button
                        key={age}
                        type="button"
                        onClick={() => setComparison(`age:${age}`)}
                        aria-pressed={active}
                        style={{ padding: '11px 19px', borderRadius: 999, border: active ? '2px solid #2563eb' : '1px solid #cbd5e1', background: active ? '#2563eb' : '#fff', color: active ? '#fff' : '#1e293b', fontWeight: active ? 700 : 500, cursor: 'pointer' }}
                      >{age}{age === ownAge ? ' ✓' : ''}</button>
                    })}
                  </div>
                  {researchData && <div role="status" aria-live="polite" style={{ padding: '30px 20px', background: '#f1f5f9', borderRadius: 16, textAlign: 'center' }}>
                    <div style={{ color: '#475569', fontWeight: 600, marginBottom: 10 }}>
                      {t(`Average readiness · Age ${selectedAge}`, `متوسط الجاهزية · الفئة العمرية ${selectedAge}`)}
                    </div>
                    <div style={{ fontSize: 'clamp(42px, 7vw, 64px)', lineHeight: 1.1, fontWeight: 800, color: typeof selectedGroup?.overall === 'number' ? readinessColor(selectedGroup.overall) : '#64748b' }}>
                      {typeof selectedGroup?.overall === 'number' ? `${selectedGroup.overall.toFixed(1)}%` : '—'}
                    </div>
                    <div style={{ color: '#64748b', marginTop: 12 }}>
                      {t(`Based on ${selectedGroup?.n ?? 0} survey respondents`, `بناءً على ${selectedGroup?.n ?? 0} مشاركًا في الاستبيان`)}
                    </div>
                  </div>}
                  <p className="survey-notice" style={{ marginTop: 16 }}>
                    {t('Live age-group averages describe the research sample, not Egypt’s population. Groups with fewer than five respondents do not display averages.', 'تصف المتوسطات العمرية المباشرة عينة البحث وليس سكان مصر. لا تُعرض المتوسطات للفئات التي تضم أقل من خمسة مشاركين.')}
                  </p>
                </>
              })()}
            </div>

            <p className="survey-notice">{t('Research note: Live descriptive comparisons reflect submitted research responses, not representative benchmarks for Egypt or its governorates. Equal dimension weights and readiness bands are provisional; review scoring assumptions before publication.', 'ملاحظة بحثية: تعكس المقارنات الوصفية المباشرة استجابات عينة البحث ولا تمثل معايير وطنية لمصر أو محافظاتها. تظل أوزان الأبعاد وحدود الجاهزية أولية ويجب مراجعتها قبل النشر.')}</p>
            <div className="survey-navigation">
              <button type="button" className="secondary-button" onClick={() => setPage('results')}>{t('← Recommendations', 'التوصيات →')}</button>
              <button type="button" className="primary-button" onClick={() => setPage('home')}>{t('Finish & Return Home', 'إنهاء والعودة للرئيسية')}</button>
            </div>
          </section>
        )}

      </main>
      <footer>AI Readiness Egypt · Academic Research Project</footer>
    </div>
  )
}

export default App
