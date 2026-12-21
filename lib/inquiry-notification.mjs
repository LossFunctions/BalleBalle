// This form has one recipient. Customer input can never select an email destination.
const recipient = 'umihuss@gmail.com'
const site = 'https://balle-balle.vercel.app/'

// Only catalog-validated fields are included in the browser submission.
export function notification(inquiry) {
  return {
    url:'https://formsubmit.co/ajax/'+recipient,
    payload:{_subject:inquiry.subject,_template:'table',_url:site,...inquiry.fields}
  }
}

