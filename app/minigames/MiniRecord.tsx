'use client';
import {useI18n} from '../i18n/provider';
import {formatNumber} from '../i18n/locale';

export default function MiniRecord({score}: {score?: number}) {
  const {t, locale} = useI18n();
  if (score === undefined) return null;
  return <p className="mini-record">{t.arcade.personalRecord(formatNumber(locale, score))}</p>;
}
