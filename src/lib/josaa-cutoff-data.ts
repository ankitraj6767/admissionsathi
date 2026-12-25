import data from '../../data/verified/josaa-2026-round5-iit-cohort.json';
import supplemental from '../../data/verified/josaa-2026-round5-iit-cohort-2.json';
import 'server-only';
import expansion from '../../data/verified/josaa-2026-round5-iit-cohort-3.json';
import { combineJosaaCohorts, validateJosaaExpansion } from './josaa-cutoffs';

export const josaaPreviousRows = combineJosaaCohorts(data, supplemental);
export const josaaCutoffRows = [...josaaPreviousRows,...validateJosaaExpansion(expansion,josaaPreviousRows)];
