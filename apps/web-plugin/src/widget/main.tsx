import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import widgetStyles from './widget.css?inline';

const HOST_ELEMENT_ID = 'jit-campus-suite-host';

function mountShadowWidget(): void {
  if (document.getElementById(HOST_ELEMENT_ID)) {
    return;
  }

  const host = document.createElement('div');
  host.id = HOST_ELEMENT_ID;
  document.body.appendChild(host);

  const shadowRoot = host.attachShadow({ mode: 'open' });

  const styleElement = document.createElement('style');
  styleElement.textContent = widgetStyles;
  shadowRoot.appendChild(styleElement);

  const mountPoint = document.createElement('div');
  mountPoint.id = 'jit-shadow-app';
  shadowRoot.appendChild(mountPoint);

  ReactDOM.createRoot(mountPoint).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', mountShadowWidget);
} else {
  mountShadowWidget();
}
