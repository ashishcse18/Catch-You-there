import React, { useState, useEffect } from 'react'
import { Linking, Platform } from 'react-native'
import type { PurchasesPackage } from 'react-native-purchases'
import { live, api } from './platform'
import { Button, Note, T, Entry } from './ui'
import { job, toast, open, useStore } from './store'

type Plan = { enabled: boolean; active: boolean; customer: string }
type Report = { days: number; km: number; samples: number }
const key = process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY
async function billing(customer: string) {
  if (!key || Platform.OS !== 'android') throw Error('Use the configured Google Play app.')
  const sdk = (require('react-native-purchases') as typeof import('react-native-purchases')).default
  if (!(await sdk.isConfigured())) sdk.configure({ apiKey: key, appUserID: customer })
  else if ((await sdk.getAppUserID()) !== customer) await sdk.logIn(customer)
  return sdk
}
export function Subscription() {
  const [plan, show] = useState<Plan>()
  const [offer, price] = useState<PurchasesPackage>()
  const [report, display] = useState<Report>()
  const [error, setError] = useState(false)
  const days = useStore((s) => s.data.devices.find((d) => d.id === s.data.device)?.historyDays)
  async function load() {
    setError(false)
    const status = await api<Plan>('plan')
    show(status)
    if (status.active) display(await api<Report>('report'))
    else if (status.enabled && key && Platform.OS === 'android') {
      const sdk = await billing(status.customer)
      const monthly = (await sdk.getOfferings()).current?.monthly
      if (monthly?.product.subscriptionPeriod === 'P1M') price(monthly)
    }
    return status.active
  }
  useEffect(() => {
    if (live && Platform.OS === 'android') void load().catch(() => setError(true))
  }, [])
  function transact(restore: boolean) {
    void job(async () => {
      if (!plan) return
      const sdk = await billing(plan.customer)
      try {
        if (restore) await sdk.restorePurchases()
        else if (offer) await sdk.purchasePackage(offer)
        if(!await load())toast('No active plan verified. Check Google Play before trying again.')
      } catch (e: any) {
        if (!e.userCancelled) toast('Purchase verification failed. Try Restore purchases.')
      }
    })
  }
  return (
    <>
      <T size={20} w={3}>
        Your 30-day travel report
      </T>
      <Note>
        See estimated distance and active days for this phone. Only saved locations count. GPS gaps over
        five minutes are excluded from distance.
      </Note>
      <Entry
        icon="clock"
        title="History retention"
        hint={days ? days + ' days saved at most' : 'Off · no new trips saved'}
        act={() => open('Privacy')}
      />
      {!live || Platform.OS !== 'android' ? (
        <Note>
          Subscriptions and reports are available in the configured Android app. No payment is taken
          here.
        </Note>
      ) : error ? (
        <Button title="Retry verification" act={() => job(load)} />
      ) : !plan ? (
        <Note>Checking your plan…</Note>
      ) : plan.active ? (
        <>
          <T w={3} size={22}>
            {report ? report.km.toFixed(1) + ' km · ' + report.days + ' days' : 'Preparing report…'}
          </T>
          {report && <Note>{report.samples} saved readings · Days counted in UTC</Note>}
        </>
      ) : !plan.enabled || !key ? (
        <Note>Billing is unavailable in this build.</Note>
      ) : (
        <>
          {offer ? (
            <>
              <Note>
                Automatically renews monthly until canceled through Google Play. Review the terms and
                final price before confirming.
              </Note>
              <Button
                title={'Subscribe · ' + offer.product.priceString + ' / month'}
                act={() => transact(false)}
              />
            </>
          ) : (
            <Note>No monthly offer available.</Note>
          )}
          <Button title="Restore purchases" kind="soft" act={() => transact(true)} />
        </>
      )}
      {plan?.enabled && (
        <Button
          kind="text"
          title="Manage in Google Play"
          act={() => void Linking.openURL('https://play.google.com/store/account/subscriptions')}
        />
      )}
    </>
  )
}
