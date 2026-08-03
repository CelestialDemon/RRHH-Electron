Imports System.ComponentModel
Imports Mysqlx

Public Class FrmBudgetQtyAdd
    Public Property FromDate As Date
    Public Property ToDate As Date
    Public Property Qty As Double
    Public Property Price As Double


    Private Sub TxtToDate_Validating(sender As Object, e As CancelEventArgs) Handles txtToDate.Validating
        Try
            ToDate = CDate(txtToDate.Text).ToString("dd/MM/yyyy")
            ToDate = DateSerial(Year(ToDate), Month(ToDate) + 1, 0)
            txtToDate.Text = FormatDateTime(Convert.ToDateTime(ToDate), DateFormat.ShortDate)
            ErrorProvider1.SetError(txtToDate, String.Empty)
        Catch ex As Exception
            ErrorProvider1.SetError(txtToDate, "Wrong data format")
        End Try
    End Sub

    Private Sub txtFromDate_Validating(sender As Object, e As CancelEventArgs) Handles txtFromDate.Validating
        Try
            FromDate = CDate(txtFromDate.Text).ToString("01/MM/yyyy")
            txtFromDate.Text = FormatDateTime(Convert.ToDateTime(FromDate), DateFormat.ShortDate)
            ErrorProvider1.SetError(txtFromDate, String.Empty)
        Catch ex As Exception
            ErrorProvider1.SetError(txtFromDate, "Wrong data format")
        End Try
    End Sub

    Private Sub txtQty_Validating(sender As Object, e As CancelEventArgs) Handles txtQty.Validating
        Try
            Qty = CDbl(txtQty.Text).ToString("N2")
            txtQty.Text = Qty.ToString
            ErrorProvider1.SetError(txtQty, String.Empty)
        Catch ex As Exception
            ErrorProvider1.SetError(txtQty, "Wrong data format")
        End Try
    End Sub

    Private Sub txtPrice_Validating(sender As Object, e As CancelEventArgs) Handles txtPrice.Validating
        Try
            Price = CDbl(txtPrice.Text).ToString("C6")
            txtPrice.Text = Price.ToString
            ErrorProvider1.SetError(txtPrice, String.Empty)
        Catch ex As Exception
            ErrorProvider1.SetError(txtPrice, "Wrong data format")
        End Try
    End Sub

    Private Sub txtPrice_KeyPress(sender As Object, e As KeyPressEventArgs) Handles txtPrice.KeyPress
        If Char.IsDigit(e.KeyChar) OrElse e.KeyChar = "," OrElse e.KeyChar = Chr(8) OrElse e.KeyChar = "." Then ' Chr(8) es Backspace
            ' Si se presiona el punto, lo reemplazamos por una coma
            If e.KeyChar = "." Then
                e.KeyChar = ","
            End If
            ' Si no es un dígito, la coma o el retroceso, lo ignoramos
        Else
            e.Handled = True ' No mostrar el carácter
        End If
    End Sub

    Private Sub txtQty_KeyPress(sender As Object, e As KeyPressEventArgs) Handles txtQty.KeyPress
        If Char.IsDigit(e.KeyChar) OrElse e.KeyChar = "," OrElse e.KeyChar = Chr(8) OrElse e.KeyChar = "." Then ' Chr(8) es Backspace
            ' Si se presiona el punto, lo reemplazamos por una coma
            If e.KeyChar = "." Then
                e.KeyChar = ","
            End If
            ' Si no es un dígito, la coma o el retroceso, lo ignoramos
        Else
            e.Handled = True ' No mostrar el carácter
        End If
    End Sub

    Private Sub txtFromDate_KeyPress(sender As Object, e As KeyPressEventArgs) Handles txtFromDate.KeyPress
        If Char.IsDigit(e.KeyChar) OrElse e.KeyChar = "." OrElse e.KeyChar = Chr(8) OrElse e.KeyChar = "/" OrElse e.KeyChar = "-" Then ' Chr(8) es Backspace
            ' Si se presiona el punto, lo reemplazamos por una coma
            If e.KeyChar = "-" Or e.KeyChar = "." Then
                e.KeyChar = "/"
            End If
            ' Si no es un dígito, la coma o el retroceso, lo ignoramos
        Else
            e.Handled = True ' No mostrar el carácter
        End If
    End Sub

    Private Sub txtToDate_KeyPress(sender As Object, e As KeyPressEventArgs) Handles txtToDate.KeyPress
        If Char.IsDigit(e.KeyChar) OrElse e.KeyChar = "." OrElse e.KeyChar = Chr(8) OrElse e.KeyChar = "/" OrElse e.KeyChar = "-" Then ' Chr(8) es Backspace
            ' Si se presiona el punto, lo reemplazamos por una coma
            If e.KeyChar = "-" Or e.KeyChar = "." Then
                e.KeyChar = "/"
            End If
            ' Si no es un dígito, la coma o el retroceso, lo ignoramos
        Else
            e.Handled = True ' No mostrar el carácter
        End If
    End Sub

    Private Sub btnAdd_Click(sender As Object, e As EventArgs) Handles btnAdd.Click
        Dim returnOK As Boolean = True
        For Each ctrl As Control In Me.Controls
            If TypeOf ctrl Is GroupBox Then
                For Each ctrl1 As Control In ctrl.Controls
                    If ErrorProvider1.GetError(ctrl1) <> "" Then
                        returnOK = False
                    End If
                Next
            End If
        Next
        If (returnOK And txtFromDate.Text <> String.Empty And txtToDate.Text <> String.Empty And txtQty.Text <> String.Empty And txtPrice.Text <> String.Empty) Then
            Me.DialogResult = DialogResult.OK
            Me.Close()
        Else
            MsgBox("Review the data, contains errors.", MsgBoxStyle.Critical)
        End If
    End Sub

    Private Sub txtFromDate_Validated(sender As Object, e As EventArgs) Handles txtFromDate.Validated
        If (txtToDate.Text <> String.Empty) Then
            If FromDate > ToDate Then
                ErrorProvider1.SetError(txtFromDate, "Bad interval of dates")
            End If
        End If
    End Sub

    Private Sub txtToDate_Validated(sender As Object, e As EventArgs) Handles txtToDate.Validated
        If (txtFromDate.Text <> String.Empty) Then
            If FromDate > ToDate Then
                ErrorProvider1.SetError(txtToDate, "Bad interval of dates")
            End If
        End If
    End Sub


End Class