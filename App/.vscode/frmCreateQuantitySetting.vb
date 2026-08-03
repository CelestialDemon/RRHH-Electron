Imports System.Windows.Forms.VisualStyles.VisualStyleElement
Imports MySql.Data.MySqlClient
Imports Mysqlx.Resultset
Imports Org.BouncyCastle.Crypto.Agreement
Imports Org.BouncyCastle.Crypto.Macs

Public Class frmCreateQuantitySetting
    Dim IdBudget As String
    Dim dtCompanyCode As New DataTable
    Dim dtCustomerPlantCode As New DataTable
    Dim dtProductCode As New DataTable
    Dim conString As String = "Data Source=vl28119.dinaserver.com;port=3306;Initial Catalog=defta_Budget;User Id=BudgetRW;password=YJuv2h8#55%%"
    Const Coma = ","
    Const ComillaSimple = "'"
    Private Sub frmCreateQuantitySetting_Load(sender As Object, e As EventArgs) Handles MyBase.Load
        txtOriginalScenario.Text = FrmBudgetQtyChanges.cbBudgetScenarios.SelectedItem
        IdBudget = FrmBudgetQtyChanges.cbBudgetScenarios.SelectedItem
        IdBudget = IdBudget.Substring(0, InStr(IdBudget, " ") - 1)
        get_dtCompanyCode()
        get_dtCustomerPlantCode()
        get_dtProductCode()
        load_ComboBoxes()
        ' Asignar el DataTable al ComboBox
        cbCompanyCode.DataSource = dtCompanyCode
        cbCompanyCode.DisplayMember = "CompanyCode" ' Columna a mostrar
        cbCompanyCode.ValueMember = "CompanyCode"     ' Columna con el valor real
    End Sub
    Private Sub get_dtCompanyCode()

        Try
            Me.Cursor = Cursors.WaitCursor
            Using con As New MySqlConnection(conString)
                Using cmd As New MySqlCommand("SELECT DISTINCT CompanyCode " _
                                                        & " FROM DeftaParts ", con)

                    cmd.CommandType = CommandType.Text
                    Using sda As New MySqlDataAdapter(cmd)
                        dtCompanyCode.Clear()
                        sda.Fill(dtCompanyCode)
                    End Using
                End Using
            End Using
            Me.Cursor = Cursors.Default
        Catch ex As Exception
            MsgBox(ex.Message, MessageBoxIcon.Error)
        End Try

    End Sub
    Private Sub get_dtCustomerPlantCode()
        Try
            Me.Cursor = Cursors.WaitCursor
            Using con As New MySqlConnection(conString)
                Using cmd As New MySqlCommand("SELECT DISTINCT CompanyCode, CustomerPlantCode " _
                                                        & " FROM DeftaParts " _
                                                        & " ORDER BY CustomerPlantCode ", con)

                    cmd.CommandType = CommandType.Text
                    Using sda As New MySqlDataAdapter(cmd)
                        dtCustomerPlantCode.Clear()
                        sda.Fill(dtCustomerPlantCode)
                    End Using
                End Using
            End Using
            Me.Cursor = Cursors.Default
        Catch ex As Exception
            MsgBox(ex.Message, MessageBoxIcon.Error)
        End Try
    End Sub
    Private Sub get_dtProductCode()
        Try
            Me.Cursor = Cursors.WaitCursor
            Using con As New MySqlConnection(conString)
                Using cmd As New MySqlCommand("SELECT DISTINCT CompanyCode, ProductCode " _
                                                        & " FROM DeftaParts " _
                                                        & " ORDER BY ProductCode ", con)

                    cmd.CommandType = CommandType.Text
                    Using sda As New MySql`DataAdapter(cmd)
                        dtProductCode.Clear()
                        sda.Fill(dtProductCode)
                    End Using
                End Using
            End Using
            Me.Cursor = Cursors.Default
        Catch ex As Exception
            MsgBox(ex.Message, MessageBoxIcon.Error)
        End Try
    End Sub

    Private Sub cbCompanyCode_SelectedIndexChanged(sender As Object, e As EventArgs) Handles cbCompanyCode.SelectedIndexChanged
        If (cbCompanyCode.SelectedIndex <> -1) Then
            Dim row() As DataRow
            Dim SelectSentence As String = "CompanyCode = " & ComillaSimple & cbCompanyCode.Text & ComillaSimple
            row = dtProductCode.Select(SelectSentence)
            ' Asignar el DataTable al ComboBox
            If (row.Length > 0) Then
                cbProductCode.DataSource = row.CopyToDataTable
                cbProductCode.DisplayMember = "ProductCode" ' Columna a mostrar
                ' cbProductCode.ValueMember = "ProductCode"     ' Columna con el valor real

            End If
            row = dtCustomerPlantCode.Select(SelectSentence)
            ' Asignar el DataTable al ComboBox
            If (row.Length > 0) Then
                cbCustomerPlantCode.DataSource = row.CopyToDataTable
                cbCustomerPlantCode.DisplayMember = "CustomerPlantCode" ' Columna a mostrar
                ' cbProductCode.ValueMember = "ProductCode"     ' Columna con el valor real

            End If
        End If



    End Sub
    Private Sub load_ComboBoxes()
        'cbIdQtyChangesType.Items.Clear()


        Dim dtResultados As New DataTable
        Try
            Me.Cursor = Cursors.WaitCursor
            Using con As New MySqlConnection(conString)
                Using cmd As New MySqlCommand("SELECT IdQtyChangesType, Type " _
                                                        & " FROM QtyChangesType ", con)

                    cmd.CommandType = CommandType.Text
                    Using sda As New MySqlDataAdapter(cmd)
                        dtResultados.Clear()
                        sda.Fill(dtResultados)
                    End Using
                End Using
            End Using
            Me.Cursor = Cursors.Default
        Catch ex As Exception
            MsgBox(ex.Message, MessageBoxIcon.Error)
        End Try
        cbIdQtyChangesType.DataSource = dtResultados
        cbIdQtyChangesType.DisplayMember = "Type" ' Columna a mostrar
        cbIdQtyChangesType.ValueMember = "IdQtyChangesType"     ' Columna con el valor real
        'For Each row In dtResultados.Rows
        ' cbIdQtyChangesType.Items.Add(row("ProductSegment"))
        'Next
    End Sub

    Private Sub bttSave_Click(sender As Object, e As EventArgs) Handles bttSave.Click
        Dim dtResultados As New DataTable
        Dim FromDate As Date
        Dim ToDate As Date

        If (IsDate(txtFromDate.Text)) Then
            FromDate = CDate(txtFromDate.Text)
        Else
            FromDate = Today()
        End If
        If (IsDate(txtToDate.Text)) Then
            ToDate = CDate(txtToDate.Text)
        Else
            ToDate = Today().AddDays(1825)
        End If
        Me.Cursor = Cursors.WaitCursor
        Try
            Using con As New MySqlConnection(conString)
                Using cmd As New MySqlCommand("SELECT * " _
                                                & " FROM DeftaParts " _
                                                & " WHERE CompanyCode = " & ComillaSimple & cbCompanyCode.Text & ComillaSimple _
                                                & " AND CustomerPlantCode = " & ComillaSimple & cbCustomerPlantCode.Text & ComillaSimple _
                                                & " AND ProductCode = " & ComillaSimple & cbProductCode.Text & ComillaSimple _
                                                & "", con)

                    cmd.CommandType = CommandType.Text
                    Using sda As New MySqlDataAdapter(cmd)
                        dtResultados.Clear()
                        sda.Fill(dtResultados)
                    End Using
                End Using
            End Using
            If (dtResultados.Rows.Count > 0) Then ' Solo se creara modificacion si existe la pieza
                Dim IdDeftaParts As String = dtResultados(0)("IdDeftaParts").ToString
                Using con As New MySqlConnection(conString)
                    Using cmd As New MySqlCommand("SELECT * " _
                                                & " FROM BudgetQtyChanges " _
                                                & " WHERE IdDeftaParts = " & ComillaSimple & IdDeftaParts & ComillaSimple _
                                                & " AND IdQtyChangesType = " & ComillaSimple & cbIdQtyChangesType.SelectedValue & ComillaSimple _
                                                & " AND IdBudget = " & ComillaSimple & IdBudget & ComillaSimple _
                                                & "", con)

                        cmd.CommandType = CommandType.Text
                        Using sda As New MySqlDataAdapter(cmd)
                            dtResultados.Clear()
                            sda.Fill(dtResultados)
                        End Using
                    End Using
                End Using
                If (dtResultados.Rows.Count = 0) Then
                    Dim InsertSentence = "INSERT INTO  BudgetQtyChanges " _
                                             & " (IdBudget, IdDeftaParts, IdQtyChangesType, FromDate, ToDate, Value, Notes) " _
                                             & " VALUES ( " _
                                             & ComillaSimple & IdBudget & ComillaSimple & Coma _
                                             & ComillaSimple & IdDeftaParts & ComillaSimple & Coma _
                                             & ComillaSimple & cbIdQtyChangesType.SelectedValue & ComillaSimple & Coma _
                                             & ComillaSimple & FromDate.ToString("yyyy/MM/dd") & ComillaSimple & Coma _
                                             & ComillaSimple & ToDate.ToString("yyyy/MM/dd") & ComillaSimple & Coma _
                                             & ComillaSimple & txtValue.Text.Replace("_", "") & ComillaSimple & Coma _
                                             & ComillaSimple & txtNotes.Text & ComillaSimple _
                                             & " )" _
                                             & ""
                    Dim RecordUpdated = DataBaseUpdate(InsertSentence)
                    If (Not RecordUpdated) Then
                        MsgBox("Error insert record on  Quantity Budget Changes.", MsgBoxStyle.Critical)
                    Else
                        ApplyQuantityChangesOnBudget(IdDeftaParts, FromDate, ToDate)
                        For Each control In grpChangeInformation.Controls
                            If TypeOf control Is System.Windows.Forms.TextBox Then
                                DirectCast(control, System.Windows.Forms.TextBox).Clear()
                            ElseIf TypeOf control Is System.Windows.Forms.ComboBox Then
                                DirectCast(control, System.Windows.Forms.ComboBox).SelectedIndex = -1
                            End If
                        Next
                        MsgBox("New record insert and apply into Quantity Budget Changes.", MsgBoxStyle.Information)
                    End If
                Else
                    MsgBox("This Quantity change settings exist for this budget. Review the data.", MsgBoxStyle.Critical)

                End If
            Else
                MsgBox("The part selected not exist on the system. Review the data.", MsgBoxStyle.Critical)
            End If
        Catch ex As Exception
            MsgBox(ex.Message, MessageBoxIcon.Error)
        End Try
        Me.Cursor = Cursors.Default
    End Sub


    Public Function ApplyQuantityChangesOnBudget(idDeftaPart As String, FromDate As Date, ToDate As Date) As Boolean
        Dim dtResultados As New DataTable
        Dim InsertSentence As String
        Dim IdBudgetQtyChanges As Int16
        Using con As New MySqlConnection(conString)
            Using cmd As New MySqlCommand("SELECT IdBudgetQtyChanges " _
                                                & " FROM BudgetQtyChanges " _
                                                & " WHERE IdDeftaParts = " & ComillaSimple & idDeftaPart & ComillaSimple _
                                                & " AND IdQtyChangesType = " & ComillaSimple & cbIdQtyChangesType.SelectedValue & ComillaSimple _
                                                & " AND IdBudget = " & ComillaSimple & IdBudget & ComillaSimple _
                                                & "", con)

                cmd.CommandType = CommandType.Text
                Using sda As New MySqlDataAdapter(cmd)
                    dtResultados.Clear()
                    sda.Fill(dtResultados)
                End Using
            End Using
        End Using
        If (dtResultados.Rows.Count > 0) Then
            IdBudgetQtyChanges = dtResultados(0)("IdBudgetQtyChanges").ToString

            Dim auxDate = FromDate
            Dim HeadSentence As String = "INSERT INTO BudgetQtyChangesApp (Date, IdBudgetQtyChanges) " _
                                                & " VALUES "
            Dim BodySentence = ""
            Do While auxDate <= ToDate
                Dim Sentence = "(" _
                                  & ComillaSimple & auxDate.ToString("yyyy/MM/dd") & ComillaSimple & Coma _
                                  & ComillaSimple & IdBudgetQtyChanges & ComillaSimple _
                                  & ")"



                If (BodySentence = "") Then
                    BodySentence = Sentence
                Else
                    BodySentence = BodySentence & "," & Sentence
                End If
                auxDate = auxDate.AddMonths(1)
            Loop

            Dim newBudgetQtyChangesApp As Boolean = DataBaseUpdate(HeadSentence & BodySentence)
            If (newBudgetQtyChangesApp = False) Then
                MsgBox("Error on  apply quantities changes to new scenario.", MsgBoxStyle.Critical)
                Return newBudgetQtyChangesApp
            End If

            ' Actualizamos las cantidades en todos los cambios MANUALES, IHS, RSA, STELLANTIS
            InsertSentence = "UPDATE BudgetQty " _
                                & " INNER JOIN " _
                                        & " (SELECT IdBudget, IdDeftaParts, Date, ROUND(sum(Value), 4) AS Value " _
                                        & " FROM BudgetQtyChanges  " _
                                        & " INNER JOIN BudgetQtyChangesApp " _
                                            & " ON BudgetQtyChangesApp.IdBudgetQtyChanges = BudgetQtyChanges.IdBudgetQtyChanges " _
                                        & " WHERE BudgetQtyChanges.IdBudgetQtyChanges = " & ComillaSimple & IdBudgetQtyChanges & ComillaSimple _
                                        & " GROUP BY IdBudget, IdDeftaParts, Date)  Changesapp " _
                                & " ON Changesapp.IdBudget = BudgetQty.IdBudget " _
                                & " AND Changesapp.IdDeftaParts = BudgetQty.IdDeftaParts " _
                                & " AND Changesapp.Date = BudgetQty.Date " _
                         & " SET BudgetQty.Qty = BudgetQty.Qty * Changesapp.Value " _
                         & " WHERE BudgetQty.IdBudget = " & IdBudget _
                                 & " AND BudgetQty.IdQtySourceType IN ('2', '3','4','5') " _
                                 & " AND BudgetQty.Date >= " & ComillaSimple & FromDate.ToString("yyyy-MM-dd") & ComillaSimple _
                                 & " AND BudgetQty.Date <= " & ComillaSimple & ToDate.ToString("yyyy-MM-dd") & ComillaSimple

            newBudgetQtyChangesApp = DataBaseUpdate(InsertSentence)
            If (newBudgetQtyChangesApp = False) Then
                MsgBox("Error on copy apply quantities changes to new scenario.", MsgBoxStyle.Critical)
                Return newBudgetQtyChangesApp
            End If


        End If
        Return True
    End Function

    Private Function DataBaseUpdate(Sentence As String) As Boolean
        Try
            Using con As New MySqlConnection(conString)
                Using cmd As New MySqlCommand(Sentence, con)
                    con.Open()
                    cmd.ExecuteNonQuery()
                    con.Close()
                End Using
            End Using
            Return True
        Catch ex As Exception
            MsgBox(ex.Message)
            Return False
        End Try


    End Function

    Private Sub bttExit_Click(sender As Object, e As EventArgs) Handles bttExit.Click
        Me.Close()
    End Sub
End Class