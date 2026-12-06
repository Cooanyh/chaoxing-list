import React, { createContext, useContext } from 'react';

const PortalContext = createContext({
  portalContainer: null,
  shadowRootEl: null,
  isShadowDom: false
});

export function PortalProvider({ value, children }) {
  return <PortalContext.Provider value={value}>{children}</PortalContext.Provider>;
}

export function usePortalContainer() {
  return useContext(PortalContext);
}
