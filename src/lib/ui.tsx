import { createContext, useCallback, useContext } from 'react'
import { connect } from './api.ts'

export const api = connect(import.meta.env.AMPLIFY_BACKEND_URL, import.meta.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY)
export type Lang = 'en' | 'hi'
export const LangContext = createContext<Lang>('en')
export const useLang = () => useContext(LangContext)
export function useT() {
  const lang = useLang()
  return useCallback((en: string, hi: string) => (lang === 'hi' ? hi : en), [lang])
}
export const locale = (lang: Lang) => (lang === 'hi' ? 'hi-IN' : 'en-IN')
export function useErrorText() {
  const t = useT()
  return (e: unknown) => {
    const code = e instanceof Error ? e.message : ''
    if (code.includes('not_found')) return t('This link does not open anything. Check that the whole link was copied. It may also have been deleted.', 'यह लिंक नहीं खुला। देखें कि पूरा लिंक कॉपी हुआ है। हो सकता है इसे मिटा दिया गया हो।')
    if (code.includes('invalid_time')) return t("This phone's clock looks wrong. Set it to automatic time.", 'इस फ़ोन की घड़ी गलत लगती है। समय ऑटोमैटिक करें।')
    if (code.includes('limit_reached')) return t('That is a lot for one day. Please rest and continue tomorrow.', 'आज के लिए बहुत हुआ। आराम करें, कल फिर करें।')
    if (code.includes('busy')) return t('Too many people are starting right now. Try again in a few minutes.', 'अभी बहुत लोग जुड़ रहे हैं। कुछ मिनट बाद कोशिश करें।')
    if (code.includes('invalid')) return t('Something in the plan is missing or too long. Check it and try again.', 'योजना में कुछ छूट गया है या बहुत लंबा है। जाँच कर फिर कोशिश करें।')
    return t('Could not connect. Check the internet and try again.', 'कनेक्ट नहीं हो पाया। इंटरनेट देखकर फिर कोशिश करें।')
  }
}
export function Problem({ text, retry }: { text: string; retry?: () => void }) {
  const t = useT()
  return <div className="sheet narrow" role="alert"><p className="lead">{text}</p><div className="row">
    {retry && <button className="btn primary" onClick={() => retry()}>{t('Try again', 'फिर कोशिश करें')}</button>}
    <a className="btn" href="#/">{t('Go to the start', 'शुरू पर जाएँ')}</a></div></div>
}
