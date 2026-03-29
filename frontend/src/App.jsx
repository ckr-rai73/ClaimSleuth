import React from 'react';
// This imports the new dashboard file you just created.
// (Ensure Dashboard.jsx is in the same folder as this App.jsx file)
import ClaimSleuthDashboard from './Dashboard'; 

function App() {
  return (
    // We wrap the dashboard in a standard React fragment or div
    // The dashboard itself already handles the dark background and styling
    <div className="antialiased">
      <ClaimSleuthDashboard />
    </div>
  );
}

export default App;