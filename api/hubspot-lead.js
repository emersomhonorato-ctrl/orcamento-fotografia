/* global process */
const HUBSPOT_CONTACTS_URL = "https://api.hubapi.com/crm/v3/objects/contacts";
const HUBSPOT_NOTES_URL = "https://api.hubapi.com/crm/v3/objects/notes";
const HUBSPOT_NOTE_TO_CONTACT_ASSOCIATION_TYPE_ID = 202;

const hubspotRequest = async (path, token, options = {}) => {
  const mergedHeaders = {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };

  Object.keys(mergedHeaders).forEach((key) => {
    if (mergedHeaders[key] === undefined) {
      delete mergedHeaders[key];
    }
  });

  const response = await fetch(path, {
    ...options,
    headers: mergedHeaders,
  });

  return response;
};

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "method_not_allowed" });
  }

  const token = process.env.HUBSPOT_ACCESS_TOKEN;

  if (!token) {
    return res.status(500).json({ error: "hubspot_not_configured" });
  }

  const {
    name = "",
    phone = "",
    email = "",
    eventType = "",
    eventDate = "",
    eventLocation = "",
    guestCount = "",
    message = "",
    source = "",
    pageUrl = "",
  } = req.body || {};

  if (!name || !phone || !email || !eventType || !eventDate || !eventLocation || !guestCount || !message) {
    return res.status(400).json({ error: "missing_required_fields" });
  }

  const [firstname, ...lastnameParts] = String(name).split(" ");
  const lastname = lastnameParts.join(" ").trim() || "-";
  const note = [
    `Tipo de trabalho: ${eventType}`,
    `Data do evento: ${eventDate}`,
    `Local do evento: ${eventLocation}`,
    `Quantidade de convidados: ${guestCount}`,
    `Mensagem: ${message}`,
    source ? `Origem: ${source}` : "",
    pageUrl ? `Página: ${pageUrl}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  let contactId;

  const existingContactResponse = await hubspotRequest(
    `${HUBSPOT_CONTACTS_URL}/${encodeURIComponent(email)}?idProperty=email`,
    token,
    { method: "GET", headers: { "Content-Type": undefined } },
  );

  if (existingContactResponse.ok) {
    const existingContact = await existingContactResponse.json();
    contactId = existingContact.id;

    const updateResponse = await hubspotRequest(
      `${HUBSPOT_CONTACTS_URL}/${encodeURIComponent(email)}?idProperty=email`,
      token,
      {
        method: "PATCH",
        body: JSON.stringify({
          properties: {
            firstname,
            lastname,
            phone,
          },
        }),
      },
    );

    if (!updateResponse.ok) {
      const errorText = await updateResponse.text();
      return res.status(updateResponse.status).json({
        error: "hubspot_contact_update_failed",
        detail: errorText,
      });
    }
  } else if (existingContactResponse.status === 404) {
    const createResponse = await hubspotRequest(HUBSPOT_CONTACTS_URL, token, {
      method: "POST",
      body: JSON.stringify({
        properties: {
          email,
          firstname,
          lastname,
          phone,
        },
      }),
    });

    if (!createResponse.ok) {
      const errorText = await createResponse.text();
      return res.status(createResponse.status).json({
        error: "hubspot_contact_create_failed",
        detail: errorText,
      });
    }

    const createdContact = await createResponse.json();
    contactId = createdContact.id;
  } else {
    const errorText = await existingContactResponse.text();
    return res.status(existingContactResponse.status).json({
      error: "hubspot_contact_lookup_failed",
      detail: errorText,
    });
  }

  const noteResponse = await hubspotRequest(HUBSPOT_NOTES_URL, token, {
    method: "POST",
    body: JSON.stringify({
      properties: {
        hs_note_body: note.replaceAll("\n", "<br>"),
        hs_timestamp: new Date().toISOString(),
      },
    }),
  });

  if (!noteResponse.ok) {
    const errorText = await noteResponse.text();
    return res.status(noteResponse.status).json({
      error: "hubspot_note_create_failed",
      detail: errorText,
    });
  }

  const noteData = await noteResponse.json();
  const associationResponse = await hubspotRequest(
    `${HUBSPOT_NOTES_URL}/${noteData.id}/associations/contact/${contactId}/${HUBSPOT_NOTE_TO_CONTACT_ASSOCIATION_TYPE_ID}`,
    token,
    {
      method: "PUT",
      headers: { "Content-Type": undefined },
    },
  );

  if (!associationResponse.ok) {
    const errorText = await associationResponse.text();
    return res.status(associationResponse.status).json({
      error: "hubspot_note_association_failed",
      detail: errorText,
    });
  }

  return res.status(200).json({ ok: true, contactId, noteId: noteData.id });
}
