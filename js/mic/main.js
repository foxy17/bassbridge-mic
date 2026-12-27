import { calibrate } from './calibrate.js';
import { check } from './check.js';
import { readInvitation } from './invitation.js';
import { showMode } from './view.js';

const invitation = readInvitation(location.hash);
showMode(invitation ? 'calibrate' : 'check');
if (invitation) calibrate(invitation);
else check();

addEventListener('hashchange', () => location.reload()); // another code was scanned
