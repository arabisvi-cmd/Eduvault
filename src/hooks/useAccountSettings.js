import { useState, useEffect } from 'react';
import { api } from '../lib/api';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import {
  getEffectiveUserType,
  persistUserLocal,
  sessionFromApiUser,
  shouldFallbackFromApi,
  userDisplayName,
} from '../utils/vaultHelpers';

export function useAccountSettings({
  currentUser,
  setCurrentUser,
  viewAsUserType,
  setViewAsUserType,
  isAccount,
  requireAuth,
  navigate,
}) {
  const [pwdCurrent, setPwdCurrent] = useState('');
  const [pwdNew, setPwdNew] = useState('');
  const [pwdConfirm, setPwdConfirm] = useState('');
  const [accountNotice, setAccountNotice] = useState('');
  const [accountError, setAccountError] = useState('');
  const [accountBusy, setAccountBusy] = useState(false);
  const [showDeleteAccountConfirm, setShowDeleteAccountConfirm] = useState(false);
  const [deleteAccountPassword, setDeleteAccountPassword] = useState('');
  const [showChangePasswordModal, setShowChangePasswordModal] = useState(false);
  const [pwdModalError, setPwdModalError] = useState('');
  const [accountNameInput, setAccountNameInput] = useState('');
  const [isEditingAccountName, setIsEditingAccountName] = useState(false);

  useEffect(() => {
    if (isAccount && currentUser) {
      setAccountNameInput(currentUser.full_name || userDisplayName(currentUser));
      setIsEditingAccountName(false);
    }
  }, [isAccount, currentUser?.email, currentUser?.full_name]);

  useEffect(() => {
    if (getEffectiveUserType(currentUser, viewAsUserType) !== 'admin') {
      setShowDeleteAccountConfirm(false);
    }
  }, [currentUser, viewAsUserType]);

  const openAccount = () => {
    if (!requireAuth()) return;
    setAccountNotice('');
    setAccountError('');
    navigate('/account');
  };

  const handleAvatarPick = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !currentUser?.email) return;
    setAccountNotice('');
    setAccountError('');
    if (!file.type.startsWith('image/')) {
      setAccountError('Please choose an image file.');
      e.target.value = '';
      return;
    }
    if (file.size > 400 * 1024) {
      setAccountError('Image must be 400KB or smaller.');
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      const imageData = reader.result;
      if (typeof imageData !== 'string') return;
      setAccountBusy(true);
      try {
        const res = await api.auth.uploadProfileImage(imageData);
        const next = sessionFromApiUser(res.user, currentUser.email, currentUser.full_name);
        setCurrentUser(next);
        setAccountNotice('Profile photo updated.');
      } catch (err) {
        if (shouldFallbackFromApi(err)) {
          const next = { ...currentUser, profile_image: imageData };
          setCurrentUser(next);
          persistUserLocal(next);
          setAccountNotice('Photo saved on this device (API unavailable).');
        } else {
          setAccountError(err.message || 'Could not upload photo.');
        }
      } finally {
        setAccountBusy(false);
        e.target.value = '';
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveName = async (e) => {
    e.preventDefault();
    setAccountNotice('');
    setAccountError('');
    if (!currentUser?.email) return;
    const trimmed = accountNameInput.trim();
    if (!trimmed) {
      setAccountError('Name cannot be empty.');
      return;
    }
    setAccountBusy(true);
    try {
      const res = await api.auth.updateProfile(trimmed);
      const next = sessionFromApiUser(res.user, currentUser.email, trimmed);
      setCurrentUser({ ...next, profile_image: currentUser.profile_image || next.profile_image });
      setAccountNameInput(trimmed);
      setIsEditingAccountName(false);
      setAccountNotice('Name updated.');
    } catch (err) {
      if (shouldFallbackFromApi(err)) {
        const next = { ...currentUser, full_name: trimmed };
        setCurrentUser(next);
        persistUserLocal(next);
        setIsEditingAccountName(false);
        setAccountNotice('Name saved on this device (API unavailable).');
      } else {
        setAccountError(err.message || 'Could not update name.');
      }
    } finally {
      setAccountBusy(false);
    }
  };

  const openChangePasswordModal = () => {
    setPwdModalError('');
    setPwdCurrent('');
    setPwdNew('');
    setPwdConfirm('');
    setShowChangePasswordModal(true);
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwdModalError('');
    if (!currentUser?.email) return;
    if (pwdNew !== pwdConfirm) {
      setPwdModalError('New passwords do not match.');
      return;
    }
    if (pwdNew.length < 8) {
      setPwdModalError('New password must be at least 8 characters.');
      return;
    }
    setAccountBusy(true);
    try {
      await api.auth.changePassword(pwdCurrent, pwdNew);
      setPwdCurrent('');
      setPwdNew('');
      setPwdConfirm('');
      setShowChangePasswordModal(false);
      setAccountNotice('Password updated successfully.');
    } catch (err) {
      if (shouldFallbackFromApi(err)) {
        setPwdModalError('Password changes are only available when connected to the EduVault API.');
      } else {
        setPwdModalError(err.message || 'Could not update password.');
      }
    } finally {
      setAccountBusy(false);
    }
  };

  const handleDeleteAccount = async (e) => {
    e.preventDefault();
    setAccountError('');
    if (!currentUser?.email || !deleteAccountPassword) {
      setAccountError('Enter your password to confirm deletion.');
      return;
    }
    setAccountBusy(true);
    try {
      await api.auth.deleteAccount(deleteAccountPassword);
      setShowDeleteAccountConfirm(false);
      setDeleteAccountPassword('');
      setCurrentUser(null);
      setViewAsUserType(null);
      if (isSupabaseConfigured && supabase) {
        try {
          await supabase.auth.signOut();
        } catch {
          /* ignored */
        }
      }
      navigate('/');
    } catch (err) {
      if (shouldFallbackFromApi(err)) {
        setAccountError('Account deletion is only available when connected to the EduVault API.');
      } else {
        setAccountError(err.message || 'Could not delete account.');
      }
    } finally {
      setAccountBusy(false);
    }
  };

  return {
    pwdCurrent,
    setPwdCurrent,
    pwdNew,
    setPwdNew,
    pwdConfirm,
    setPwdConfirm,
    accountNotice,
    accountError,
    setAccountError,
    accountBusy,
    showDeleteAccountConfirm,
    setShowDeleteAccountConfirm,
    deleteAccountPassword,
    setDeleteAccountPassword,
    showChangePasswordModal,
    setShowChangePasswordModal,
    pwdModalError,
    accountNameInput,
    setAccountNameInput,
    isEditingAccountName,
    setIsEditingAccountName,
    openAccount,
    handleAvatarPick,
    handleSaveName,
    openChangePasswordModal,
    handleChangePassword,
    handleDeleteAccount,
  };
}
