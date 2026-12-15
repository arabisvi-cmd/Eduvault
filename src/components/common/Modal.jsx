import React from 'react';
import { X } from 'lucide-react';

export function Modal({ title, icon: Icon, onClose, children, cardClassName = '' }) {
  return (
    <div className="gdrive-modal-overlay" onClick={onClose}>
      <div className={`gdrive-move-modal-card ${cardClassName}`.trim()} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header-standard">
          <div className="modal-title-row">
            {Icon && <Icon size={20} className="modal-title-icon" />}
            <h3>{title}</h3>
          </div>
          <button className="modal-close-icon-btn" onClick={onClose}>
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
