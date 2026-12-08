import React from 'react'
import { assets } from '../../assets/assets'
import { Link } from 'react-router-dom';
import { useAppContext } from '../../context/AppContext';

const NavbarOwner = () => {

    const {user, logout, navigate} = useAppContext()

    const logoutOwner = ()=>{
      logout()
      navigate('/owner/login')
    }

  return (
    <div className='flex items-center justify-between px-6 md:px-10 py-4 text-gray-500 border-b border-borderColor relative transition-all'>
      <Link to='/'>
        <img src={assets.logo} alt="" className="h-7"/>
      </Link>
      <div className='flex items-center gap-4'>
        <p>Welcome, {user?.name || "Owner"}</p>
        <button onClick={logoutOwner} className="px-4 py-1.5 border border-borderColor rounded-md text-gray-700 cursor-pointer">Logout</button>
      </div>
    </div>
  )
}

export default NavbarOwner
