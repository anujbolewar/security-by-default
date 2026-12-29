const $ = selector => document.querySelector(selector);
const cases = [
  ['POST /profile · Origin: https://other.example', 'csrf', '403 Forbidden', 'The origin is outside your trusted list.'],
  ['POST /profile · Origin: https://shop.example', '', '', 'The origin matches your trusted storefront.'],
  ['POST /reset · 6th request in 60 seconds', 'rate-limit', '429 Too Many Requests', 'The five-request budget is spent.'],
  ['GET /search · q=<script>', 'xss', '403 Forbidden', 'The query contains a script marker.']
];
function render(protect = $('#protect').ariaPressed === 'true') {
  const [request, rule, status, why] = cases[$('#case').selectedIndex];
  const blocked = Boolean(protect && rule);
  $('#protect').ariaPressed = String(protect);
  $('#monitor').ariaPressed = String(!protect);
  $('#demo').classList.toggle('stop', blocked);
  $('.gate').textContent = blocked ? '×' : '→';
  $('#request').textContent = request;
  $('#tag').textContent = rule || 'no match';
  $('#result').textContent = blocked ? status : 'Forwarded to route';
  $('#why').textContent = why + (blocked ? ' The SDK logs the event and stops the request.'
    : rule ? ' The SDK logs the event and lets the route respond.' : ' Your route handles the request.');
}
$('#monitor').onclick = () => render(false);
$('#protect').onclick = () => render(true);
$('#case').onchange = () => render();
document.querySelectorAll('[data-case]').forEach(button => {
  button.onclick = () => {
    $('#case').selectedIndex = Number(button.dataset.case);
    render(button.dataset.case !== '3');
    $('#demo').scrollIntoView({block:'center'});
    $('#case').focus({preventScroll:true});
  };
});
render(true);

const examples = [
`const express = require('express');
const { SecurityEngine } = require('@security-by-default/node');
const app = express();
app.use(express.json({ limit: '32kb' }));
app.use(new SecurityEngine({
  mode: 'monitor',
  csrfOrigins: ['https://shop.example']
}).middleware());
app.post('/profile', (req, res) => res.sendStatus(204));
app.listen(3000);`,
`from fastapi import FastAPI
from security_by_default import SecurityMiddleware

app = FastAPI()
app.add_middleware(SecurityMiddleware,
    mode="monitor",
    csrf_origins=["https://shop.example"])

@app.post("/profile")
def update():
    return {"ok": True}`,
`# asgi.py
from django.core.asgi import get_asgi_application
from security_by_default import SecurityMiddleware

# After setting DJANGO_SETTINGS_MODULE
application = SecurityMiddleware(
    get_asgi_application(),
    mode="monitor",
    csrf_origins=["https://shop.example"])
# Keep Django CSRF middleware enabled.`,
`from flask import Flask
from security_by_default import init_flask

app = Flask(__name__)
init_flask(app, mode="monitor",
           csrf_origins=["https://shop.example"])

@app.post("/profile")
def update():
    return {"ok": True}`
];
const tabs = document.querySelectorAll('.tabs button, .choices button');
function select(i) {
  tabs.forEach((button, j) => { button.ariaPressed = String(i === j % examples.length); });
  const framework = ['express', 'fastapi', 'django', 'flask'][i];
  const command = i ? 'python -m pip install ' + framework + ' ../security-by-default/sdk/python'
    : 'npm install express ../security-by-default/sdk/node --install-links';
  $('#command').textContent = $('#install').textContent = command;
  $('#hint').textContent = 'In your app folder, clone once, then install. ' +
    (i ? 'Use a Python 3.10+ virtual environment.' : 'Requires Node.js 18+ and npm 9+.');
  $('#source').textContent = examples[i];
  document.querySelectorAll('.copy').forEach(button => {
    button.textContent = button.dataset.id === 'clone' ? 'Copy clone command' : 'Copy';
  });
}
tabs.forEach((button, i) => { button.onclick = () => select(i % examples.length); });
select(0);
document.querySelectorAll('.copy').forEach(button => {
  const label = button.textContent;
  let timer;
  button.onclick = async () => {
    const field = document.getElementById(button.dataset.id);
    const value = field.textContent;
    clearTimeout(timer);
    try {
      await navigator.clipboard.writeText(value);
      if (value !== field.textContent) return;
      button.textContent = button.dataset.id === 'clone' ? 'Clone command copied' : 'Copied!';
    } catch {
      field.hidden = false;
      window.getSelection().selectAllChildren(field);
      button.textContent = 'Text selected';
    }
    timer = setTimeout(() => { button.textContent = label; }, 2000);
  };
});
