function onFormSubmit(event) {
  if (!event || !event.namedValues) {
    throw new Error('Install this function as a spreadsheet form-submit trigger.')
  }

  const properties = PropertiesService.getScriptProperties()
  const endpoint = properties.getProperty('MEMBER_FORM_WEBHOOK_URL')
  const secret = properties.getProperty('MEMBER_FORM_SECRET')
  if (!endpoint || !secret) {
    throw new Error('Set MEMBER_FORM_WEBHOOK_URL and MEMBER_FORM_SECRET in Script Properties.')
  }

  const fields = event.namedValues
  const payload = {
    fullName: firstValue(fields['Full name']),
    phone: firstValue(fields['Phone']),
    email: firstValue(fields['KU email']),
    registrationNumber: firstValue(fields['Registration number']),
    course: firstValue(fields['Course']),
    yearOfStudy: firstValue(fields['Year of study']),
    roleInCrew: firstValue(fields['Role in crew'])
  }

  const response = UrlFetchApp.fetch(endpoint, {
    method: 'post',
    contentType: 'application/json',
    headers: { 'x-webhook-secret': secret },
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  })

  const status = response.getResponseCode()
  if (status < 200 || status >= 300) {
    throw new Error(`Member sync failed with HTTP ${status}. Check the webhook execution and server logs.`)
  }
}

function firstValue(values) {
  return Array.isArray(values) && values.length ? String(values[0]).trim() : ''
}
