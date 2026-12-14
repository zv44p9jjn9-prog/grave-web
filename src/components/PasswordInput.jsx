import { useState } from 'react'
import { MdOutlineVisibility, MdOutlineVisibilityOff } from 'react-icons/md'
import './password-input.css'

export default function PasswordInput({ id, name, placeholder, value, onChange }) {
  const [show, setShow] = useState(false)

  return (
    <div className="password-wrap">
      <input
        id={id}
        name={name}
        type={show ? 'text' : 'password'}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        autoComplete="current-password"
      />

      <button
        type="button"
        className="eye-btn"
        onClick={() => setShow(!show)}
        aria-label={show ? 'Hide password' : 'Show password'}
        aria-pressed={show}
      >
        {show ? <MdOutlineVisibilityOff /> : <MdOutlineVisibility />}
      </button>
    </div>
  )
}