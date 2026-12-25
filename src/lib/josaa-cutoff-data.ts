import data from '../../data/verified/josaa-2026-round5-iit-cohort.json';
import { validateJosaaCohort } from './josaa-cutoffs';

export const josaaCutoffRows = validateJosaaCohort(data);
