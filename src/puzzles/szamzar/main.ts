import '../../styles/alap.css';
import './szamzar.css';
import { inditKeret } from '../../core/keret';
import { szamzar } from './index';

inditKeret(document.querySelector('main')!, { forras: () => szamzar });
