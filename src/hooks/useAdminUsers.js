import { useState, useEffect } from 'react';
import { api } from '../lib/api';
import { isAdminUser } from '../utils/vaultHelpers';

export function useAdminUsers({ currentUser, isAdminUsers }) {
  const [adminUsers, setAdminUsers] = useState([]);
  const [adminUsersLoading, setAdminUsersLoading] = useState(false);
  const [adminUsersError, setAdminUsersError] = useState('');
  const [adminUserNotice, setAdminUserNotice] = useState('');
  const [adminUserBusy, setAdminUserBusy] = useState(false);
  const [newUserName, setNewUserName] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserType, setNewUserType] = useState('student');
  const [newUserInstitution, setNewUserInstitution] = useState('inst-1');
  const [newUserClass, setNewUserClass] = useState('class-10');
  const [newUserDivision, setNewUserDivision] = useState('');
  const [editingRosterUser, setEditingRosterUser] = useState(null);
  const [editUserName, setEditUserName] = useState('');
  const [editUserEmail, setEditUserEmail] = useState('');
  const [editUserType, setEditUserType] = useState('student');
  const [editUserInstitution, setEditUserInstitution] = useState('inst-1');
  const [editUserClass, setEditUserClass] = useState('class-10');
  const [editUserDivision, setEditUserDivision] = useState('');

  const loadAdminUsers = async () => {
    if (!currentUser?.email || !isAdminUser(currentUser)) return;
    setAdminUsersLoading(true);
    setAdminUsersError('');
    try {
      const rows = await api.admin.listUsers();
      setAdminUsers(rows);
    } catch (err) {
      setAdminUsersError(err.message || 'Could not load users');
    } finally {
      setAdminUsersLoading(false);
    }
  };

  useEffect(() => {
    if (!isAdminUsers || !currentUser || !isAdminUser(currentUser)) return;
    loadAdminUsers();
  }, [isAdminUsers, currentUser?.email]);

  const openEditRosterUser = (row) => {
    setEditingRosterUser(row);
    setEditUserName(row.full_name || '');
    setEditUserEmail(row.email);
    setEditUserType(row.user_type || 'student');
    setEditUserInstitution(row.institution || 'inst-1');
    setEditUserClass(row.class_grade || 'class-10');
    setEditUserDivision(row.class_division || '');
    setAdminUsersError('');
  };

  const handleUpdateRosterUser = async (e) => {
    e.preventDefault();
    if (!editingRosterUser) return;
    setAdminUserNotice('');
    setAdminUsersError('');
    if (editUserType === 'student' && !editUserClass) {
      setAdminUsersError('Class is required for students.');
      return;
    }
    setAdminUserBusy(true);
    try {
      await api.admin.updateUser(editingRosterUser.email, {
        full_name: editUserName.trim(),
        email: editUserEmail.trim(),
        user_type: editUserType,
        institution: editUserInstitution,
        class_grade: editUserType === 'student' ? editUserClass : '',
        class_division: editUserDivision.trim(),
      });
      setAdminUserNotice(`Updated ${editUserEmail.trim()}.`);
      setEditingRosterUser(null);
      await loadAdminUsers();
    } catch (err) {
      setAdminUsersError(err.message || 'Could not update user');
    } finally {
      setAdminUserBusy(false);
    }
  };

  const handleCreateRosterUser = async (e) => {
    e.preventDefault();
    setAdminUserNotice('');
    setAdminUsersError('');
    const email = newUserEmail.trim();
    if (!email) {
      setAdminUsersError('Email is required.');
      return;
    }
    if (newUserType === 'student' && !newUserClass) {
      setAdminUsersError('Class is required for students.');
      return;
    }
    setAdminUserBusy(true);
    try {
      await api.admin.createUser({
        full_name: newUserName.trim(),
        email,
        user_type: newUserType,
        institution: newUserInstitution,
        class_grade: newUserType === 'student' ? newUserClass : '',
        class_division: newUserDivision.trim(),
      });
      setAdminUserNotice(`Added ${email} to the school roster.`);
      setNewUserName('');
      setNewUserEmail('');
      setNewUserDivision('');
      await loadAdminUsers();
    } catch (err) {
      setAdminUsersError(err.message || 'Could not add user');
    } finally {
      setAdminUserBusy(false);
    }
  };

  return {
    adminUsers,
    adminUsersLoading,
    adminUsersError,
    adminUserNotice,
    adminUserBusy,
    newUserName,
    setNewUserName,
    newUserEmail,
    setNewUserEmail,
    newUserType,
    setNewUserType,
    newUserInstitution,
    setNewUserInstitution,
    newUserClass,
    setNewUserClass,
    newUserDivision,
    setNewUserDivision,
    editingRosterUser,
    setEditingRosterUser,
    editUserName,
    setEditUserName,
    editUserEmail,
    setEditUserEmail,
    editUserType,
    setEditUserType,
    editUserInstitution,
    setEditUserInstitution,
    editUserClass,
    setEditUserClass,
    editUserDivision,
    setEditUserDivision,
    openEditRosterUser,
    handleUpdateRosterUser,
    handleCreateRosterUser,
  };
}
