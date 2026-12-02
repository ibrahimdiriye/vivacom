const enquiry = document.querySelector('#project-enquiry');
const sendButton = enquiry.querySelector('[type="submit"]');
const feedback = document.querySelector('#enquiry-status');

enquiry.addEventListener('input', event => {
  event.target.setCustomValidity('');
  feedback.textContent = '';
});

async function sendEnquiry(event) {
  event.preventDefault();
  if (sendButton.disabled) return;

  const fields = Object.fromEntries(new FormData(enquiry));
  for (const [name, value] of Object.entries(fields)) {
    if (!value.trim()) {
      const input = enquiry.elements.namedItem(name);
      input.setCustomValidity('Please complete this field.');
      input.reportValidity();
      return;
    }
    fields[name] = value.trim();
  }

  sendButton.disabled = true;
  feedback.textContent = 'Sending your enquiry…';
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetch(enquiry.action, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify(fields),
      signal: controller.signal
    });
    if (!response.ok) {
      feedback.textContent = response.status === 422
        ? 'Please check your details and try again.'
        : 'The contact service could not accept your enquiry. You can email or call the team below.';
      return;
    }
    if (response.status !== 204) {
      // An HTML landing page after a redirect is not a submission receipt.
      await response.json();
    }
    feedback.textContent = 'Thank you. Your enquiry has been sent.';
    const unchanged = Object.entries(fields).every(([name, value]) =>
      enquiry.elements.namedItem(name).value.trim() === value
    );
    if (unchanged) enquiry.reset();
  } catch {
    feedback.textContent = 'We couldn’t confirm delivery. Your message is still here. You can also use the main contact page or call the team below.';
  } finally {
    clearTimeout(timeout);
    sendButton.disabled = false;
  }
}

if (window.fetch && window.AbortController && FormData.prototype.entries && Object.fromEntries) {
  enquiry.addEventListener('submit', sendEnquiry);
}
