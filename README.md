# DOMKING-CYBER Frontend

## 1. Project overview

DOMKING-CYBER is the browser-based interface for a cyber, printing and document-services business. It provides pages for customers to create accounts, sign in, view services, submit orders, upload documents where required, make payment and send messages. It also provides an administrator area for managing services, booking availability, orders and customer messages.

This folder contains the frontend only. The application relies on a separately running Java Spring Boot backend and its database for authentication and saved business data.

## 2. Technologies

- HTML5 – page structure
- CSS3 (`style.css`) – layout, styling and responsive presentation
- JavaScript (`script.js`) – page behaviour, form handling and API communication
- Spring Boot REST API – backend services (run separately)

## 3. Main files and pages

| File | Purpose |
|---|---|
| `index.html` | Home page and introduction to DOMKING-CYBER |
| `services.html` | Displays the available services |
| `service.html` | General service detail page |
| `printing.html` | Printing service information and ordering interface |
| `photocopy.html` | Photocopy service information and ordering interface |
| `scanning.html` | Scanning service information and ordering interface |
| `lamination.html` | Lamination service information and ordering interface |
| `login.html` | Customer login |
| `register.html` | Customer account registration |
| `forgot-password.html` | Starts the password-recovery process |
| `reset-password.html` | Password-reset page |
| `contact.html` | Business contact information and customer message form |
| `my-orders.html` | Shows the signed-in customer's orders |
| `admin-login.html` | Administrator login page |
| `admin.html` | Administrator dashboard for services, booking/payment settings, orders and messages |
| `binding.html` | Binding service page |
| `config.js` | Backend API address configuration |
| `script.js` | Shared JavaScript, authentication checks, API requests and page interactions |
| `style.css` | Shared styles for the website |

## 4. Requirements

- A modern web browser (Chrome, Firefox, Edge or similar).
- A code editor such as Visual Studio Code.
- The DOMKING-CYBER Java Spring Boot backend running separately.
- Access to the backend database through the backend configuration.

## 5. Configure the backend connection

Open `config.js`. The current setting is:

```javascript
window.API_BASE = "http://localhost:8080/api";
```

This means the frontend sends API requests to a backend running on the same computer at port `8080`.

If your backend uses a different port or deployed address, change the value to the correct backend API base URL. For example:

```javascript
window.API_BASE = "http://localhost:8081/api";
```

Use the actual port and address printed or configured by your Spring Boot application. Do not add a trailing slash unless the backend is configured to expect it. Keep the `config.js` file included on the pages that load it.

## 6. Run the frontend locally

1. Extract the frontend ZIP file into a folder on your computer.
2. Open the extracted `frontend` folder in Visual Studio Code.
3. Confirm that `config.js` points to the correct running backend API.
4. Start the Java Spring Boot backend and wait until it finishes starting successfully.
5. In Visual Studio Code, open `index.html` and use **Open with Live Server** (if the Live Server extension is installed).
6. The website should open in your browser using a local web address, commonly similar to `http://127.0.0.1:5500`.
7. Register a customer account and test login, services and ordering. Use the administrator login page for the administrator area.

You can also serve the folder with another local HTTP development server. Avoid opening pages directly with a `file:///` address because browser security restrictions can interfere with API requests.

## 7. Main functionality

### Customer area

- Create a customer account and log in.
- Access the services pages after authentication where the page's access guard requires it.
- View available services and service details.
- Place service orders and select booking details where enabled by the backend settings.
- Upload documents for orders where the service supports document uploads.
- View personal orders on `my-orders.html`.
- Submit payment transaction details when prompted by the ordering process.
- Send a message through the contact form.
- Use the password-recovery and reset pages.

### Administrator area

- Sign in through `admin-login.html`.
- Open the administrator dashboard at `admin.html`.
- Add and manage services and their orderable items.
- Configure available booking days, opening and closing times, appointment intervals and blocked dates.
- Configure service prices and payment instructions supported by the backend.
- View and manage customer orders, including their payment and completion status.
- View customer messages.
- View dashboard activity indicators and enable browser notifications where supported by the browser.

The dashboard depends on the backend returning the relevant data. If a count, order list or message list is empty, check the backend API response and database as well as the browser console.

## 8. Important notes

- Keep `index.html`, the other HTML pages, `config.js`, `script.js` and `style.css` together in the same frontend folder unless you also update their relative file paths.
- Do not remove `config.js` or `script.js` from pages that depend on the shared API and page logic.
- Do not rename HTML element IDs or form IDs casually. The JavaScript uses these identifiers to find forms, buttons, tables and dashboard elements.
- The frontend does not store the authoritative customer, service, order or message records. Those are handled by the backend and database.
- Customer and administrator access must be enforced by the backend as well as by frontend page checks. A frontend-only check is not a security boundary.
- Use HTTPS and an appropriately secured backend URL when deploying publicly. Do not put database passwords, private API secrets or administrator credentials in frontend JavaScript.

## 9. Troubleshooting

### “Cannot connect to the server”
1. Confirm that the Spring Boot backend is running.
2. Check the port in the backend startup console.
3. Make sure `window.API_BASE` in `config.js` matches the backend address and API context path.
4. Open the browser Developer Tools (F12), select **Console** and **Network**, then retry the action.
5. Check for CORS errors or failed API requests and review the backend console for the matching request/error.

### Login or registration does not work
- Confirm the backend is running and the API URL is correct.
- Check the failed request in Developer Tools → Network.
- Review the backend console and database connection.
- Check that the backend authentication endpoints and request fields match what the frontend sends.

### Services, orders or messages do not load
- Confirm the relevant backend endpoints are available.
- Check the Network tab for failed requests and their HTTP status codes.
- Confirm that records exist in the database and that the signed-in account has the required permissions.

### Dashboard counters remain at zero
- Confirm that orders or messages actually exist in the backend.
- Check that the dashboard's API requests succeed and return the expected data structure.
- Check the browser Console and Network tabs and the Spring Boot logs. A zero counter does not by itself prove that the frontend styling is faulty.

### Styling is missing
- Confirm `style.css` is in the same folder as the HTML pages.
- Check that each page links to `style.css` using the correct relative path.
- Refresh the browser after saving changes.

## 10. Deployment

When publishing the frontend, upload the contents of the frontend folder to your chosen static web host. Update `config.js` so `window.API_BASE` points to the publicly reachable backend API. Configure the backend's CORS settings to allow the deployed frontend origin. Use HTTPS for both frontend and backend and verify authentication, file uploads, ordering and administrator operations after deployment.

## 11. Project structure

```text
frontend/
├── admin-login.html
├── admin.html
├── binding.html
├── config.js
├── contact.html
├── forgot-password.html
├── index.html
├── lamination.html
├── login.html
├── my-orders.html
├── photocopy.html
├── printing.html
├── register.html
├── reset-password.html
├── scanning.html
├── service.html
├── services.html
├── script.js
└── style.css
```

---

**Project:** DOMKING-CYBER Frontend  
**Year:** 2026  
**Backend:** Java Spring Boot REST API (maintained separately)
