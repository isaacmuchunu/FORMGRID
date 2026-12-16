import React from 'react';
import {createRoot} from 'react-dom/client';
import {createShell} from './shell.js';
import './styles.css';
import './shell.css';
createRoot(document.getElementById('root')).render(React.createElement(createShell(React)));
