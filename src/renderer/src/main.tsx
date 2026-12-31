import { ErrorBoundary } from './ErrorBoundary'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import '@fontsource-variable/montserrat'
import '@fontsource-variable/oswald'
import '@fontsource-variable/playfair-display'
import '@fontsource-variable/playfair-display/wght-italic.css'
import '@fontsource-variable/lora'
import './styles.css'
import './skin.css'
import { Operator } from './operator/Operator'
import { Output } from './Output'
import { Stage } from './Stage'
import { installWebShim } from './webShim'

// One UI bundle, three "screens". The main process opens us with #/operator, #/output or #/stage.
if (!(window as unknown as { lumina?: unknown }).lumina) installWebShim() // opened in a plain browser (OBS / vMix)
const route = location.hash.replace(/^#\/?/, '')
document.body.dataset.route = route || 'operator'

const Screen = route === 'output' ? Output : route === 'stage' ? Stage : Operator
createRoot(document.getElementById('root')!).render(<ErrorBoundary><Screen /></ErrorBoundary>)
