import data from '../../data/verified/josaa-2026-round5-iit-cohort.json';
import supplemental from '../../data/verified/josaa-2026-round5-iit-cohort-2.json';
import { combineJosaaCohorts } from './josaa-cutoffs';

export const josaaCutoffRows = combineJosaaCohorts(data, supplemental);
