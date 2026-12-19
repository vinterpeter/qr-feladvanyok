import '../../src/styles/alap.css';
import './proba.css';
import { inditKeret } from '../../src/core/keret';
import { probaFeladvany } from './proba-feladvany';

inditKeret(document.querySelector('main')!, { forras: () => ({ ...probaFeladvany, ujraGomb: false }) });
